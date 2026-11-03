import asyncio
import io
import threading
from datetime import UTC, datetime
from unittest.mock import patch
from uuid import uuid4

import pytest
from fastapi import HTTPException
from starlette.datastructures import UploadFile as StarletteUploadFile

from models.category import Category
from models.college import College
from models.listing import Listing
from models.listing_image import ListingImage
from models.users import User
from schemas.auth import UserProfile
from schemas.listings import ListingCreate, ListingResponse
from services.cloudinary_service import MAX_IMAGE_SIZE
from services.listing_services import create_listing


class ListingSessionStub:
    def __init__(self, *, category_active: bool = True, fail_commit: bool = False):
        self.college_id = uuid4()
        self.category_id = uuid4()
        self.category_active = category_active
        self.fail_commit = fail_commit
        self.active_transaction = False
        self.rollback_count = 0
        self.commit_count = 0
        self.flush_count = 0
        self.added = []
        self.listing = None
        self.image_rows = []
        self.database_call_threads = []
        self.committed_rows = []

    def _record_database_call(self):
        self.database_call_threads.append(threading.get_ident())

    def get(self, model, _identity):
        self._record_database_call()
        self.active_transaction = True
        if model is College:
            return College(
                id=self.college_id,
                name="Test College",
                city="Test City",
                state="Test State",
            )
        if model is Category:
            return Category(
                id=self.category_id,
                name="Books",
                slug="books",
                is_active=self.category_active,
            )
        return None

    def rollback(self):
        self._record_database_call()
        self.rollback_count += 1
        self.active_transaction = False
        self.added.clear()
        self.image_rows.clear()

    def add(self, value):
        self._record_database_call()
        self.active_transaction = True
        self.added.append(value)
        if isinstance(value, Listing):
            self.listing = value
        elif isinstance(value, ListingImage):
            self.image_rows.append(value)

    def flush(self):
        self._record_database_call()
        self.active_transaction = True
        self.flush_count += 1
        now = datetime.now(UTC)
        if self.listing is not None and self.listing.id is None:
            self.listing.id = uuid4()
            self.listing.created_at = now
            self.listing.updated_at = now
            self.listing.sold_at = None
        for image in self.image_rows:
            if image.id is None:
                image.id = uuid4()
                image.created_at = now

    def scalar(self, _statement):
        self._record_database_call()
        self.active_transaction = True
        self.listing.seller = User(
            id=self.listing.seller_id,
            full_name="Test Seller",
            email="seller@example.com",
            password_hash="not-used",
            college_id=self.college_id,
            telegram_username="test-seller",
        )
        self.listing.college = College(
            id=self.college_id,
            name="Test College",
            city="Test City",
            state="Test State",
        )
        self.listing.category = Category(
            id=self.category_id,
            name="Books",
            slug="books",
            is_active=True,
        )
        self.listing.images = self.image_rows
        return self.listing

    def commit(self):
        self._record_database_call()
        self.active_transaction = True
        if self.fail_commit:
            raise RuntimeError("simulated database commit failure")
        self.commit_count += 1
        self.committed_rows = [self.listing, *self.image_rows]
        self.active_transaction = False


def make_listing_request(db):
    seller = UserProfile(
        id=uuid4(),
        full_name="Test Seller",
        email="seller@example.com",
        college_id=db.college_id,
        role="student",
        status="active",
        telegram_username="test-seller",
    )
    listing_data = ListingCreate(
        title="Test listing",
        description="A sufficiently detailed listing description.",
        price="10.00",
        category_id=db.category_id,
    )
    return seller, listing_data


def make_upload_files(count: int) -> list[StarletteUploadFile]:
    return [
        StarletteUploadFile(io.BytesIO(f"image-{index}".encode()), filename=f"{index}.png")
        for index in range(count)
    ]


@pytest.mark.asyncio
async def test_invalid_category_rolls_back_before_cloudinary_upload():
    db = ListingSessionStub(category_active=False)
    seller, listing_data = make_listing_request(db)

    with (
        patch("services.listing_services.upload_listing_image") as upload,
        pytest.raises(HTTPException) as error,
    ):
        await create_listing(db, seller, listing_data, [object()])

    assert error.value.status_code == 400
    assert db.rollback_count == 1
    assert not db.active_transaction
    upload.assert_not_awaited()


@pytest.mark.asyncio
async def test_cloudinary_failure_cleans_prior_upload_without_open_db_transaction():
    db = ListingSessionStub()
    seller, listing_data = make_listing_request(db)
    files = make_upload_files(2)
    upload_order = []

    async def upload_image(file):
        assert not db.active_transaction
        assert not db.added
        upload_order.append(file)
        if len(upload_order) == 2:
            raise HTTPException(status_code=502, detail="Cloudinary upload failed")
        return {"image_url": "https://images.test/one.webp", "storage_key": "one"}

    with (
        patch("services.listing_services.upload_listing_image", side_effect=upload_image),
        patch("services.listing_services.cloudinary.uploader.destroy") as destroy,
        pytest.raises(HTTPException) as error,
    ):
        await create_listing(db, seller, listing_data, files)

    assert error.value.status_code == 502
    assert len(upload_order) == 2
    assert db.rollback_count == 1
    assert db.commit_count == 0
    destroy.assert_called_once_with("one", resource_type="image")
    assert all(image.file.closed for image in files)


@pytest.mark.asyncio
async def test_database_failure_rolls_back_and_cleans_uploaded_asset():
    db = ListingSessionStub(fail_commit=True)
    seller, listing_data = make_listing_request(db)
    files = make_upload_files(1)

    async def upload_image(_file):
        assert not db.active_transaction
        return {"image_url": "https://images.test/one.webp", "storage_key": "one"}

    with (
        patch("services.listing_services.upload_listing_image", side_effect=upload_image),
        patch("services.listing_services.cloudinary.uploader.destroy") as destroy,
        pytest.raises(RuntimeError, match="simulated database commit failure"),
    ):
        await create_listing(db, seller, listing_data, files)

    assert db.rollback_count == 2
    assert db.commit_count == 0
    assert not db.active_transaction
    assert db.committed_rows == []
    destroy.assert_called_once_with("one", resource_type="image")
    assert files[0].file.closed


@pytest.mark.asyncio
async def test_persistence_is_atomic_and_db_calls_run_off_event_loop():
    db = ListingSessionStub()
    seller, listing_data = make_listing_request(db)
    event_loop_thread = threading.get_ident()
    uploaded_files = make_upload_files(2)
    upload_order = []

    async def upload_image(file):
        assert not db.active_transaction
        upload_order.append(file)
        await asyncio.sleep(0)
        return {
            "image_url": f"https://images.test/{len(upload_order)}.webp",
            "storage_key": str(len(upload_order)),
        }

    with patch(
        "services.listing_services.upload_listing_image",
        side_effect=upload_image,
    ):
        response = await create_listing(db, seller, listing_data, uploaded_files)

    assert isinstance(response, ListingResponse)
    assert response.seller_name == "Test Seller"
    assert [image.sort_order for image in response.images] == [1, 2]
    assert upload_order == uploaded_files
    assert db.flush_count == 2
    assert db.commit_count == 1
    assert len(db.committed_rows) == 3
    assert not db.active_transaction
    assert db.database_call_threads
    assert all(thread_id != event_loop_thread for thread_id in db.database_call_threads)
    assert all(image.file.closed for image in uploaded_files)


@pytest.mark.asyncio
async def test_image_files_close_when_reference_validation_fails():
    db = ListingSessionStub(category_active=False)
    seller, listing_data = make_listing_request(db)
    files = make_upload_files(1)

    with (
        patch("services.listing_services.upload_listing_image") as upload,
        pytest.raises(HTTPException),
    ):
        await create_listing(db, seller, listing_data, files)

    upload.assert_not_awaited()
    assert files[0].file.closed


@pytest.mark.asyncio
async def test_image_file_closes_when_image_validation_fails():
    db = ListingSessionStub()
    seller, listing_data = make_listing_request(db)
    files = [StarletteUploadFile(io.BytesIO(b"invalid image data"), filename="bad.png")]

    with pytest.raises(HTTPException) as error:
        await create_listing(db, seller, listing_data, files)

    assert error.value.status_code == 400
    assert files[0].file.closed


@pytest.mark.asyncio
async def test_image_file_closes_when_parsed_file_size_is_oversized():
    db = ListingSessionStub()
    seller, listing_data = make_listing_request(db)
    files = [
        StarletteUploadFile(
            io.BytesIO(b"oversized image"),
            filename="large.png",
            size=MAX_IMAGE_SIZE + 1,
        )
    ]

    with pytest.raises(HTTPException) as error:
        await create_listing(db, seller, listing_data, files)

    assert error.value.status_code == 413
    assert files[0].file.closed


@pytest.mark.asyncio
async def test_image_files_close_when_upload_task_is_cancelled():
    db = ListingSessionStub()
    seller, listing_data = make_listing_request(db)
    files = make_upload_files(2)
    upload_started = asyncio.Event()

    async def wait_for_cancellation(_file):
        upload_started.set()
        await asyncio.Event().wait()

    with patch(
        "services.listing_services.upload_listing_image",
        side_effect=wait_for_cancellation,
    ):
        task = asyncio.create_task(create_listing(db, seller, listing_data, files))
        await upload_started.wait()
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

    assert all(image.file.closed for image in files)