import io
import os
from unittest.mock import patch

import pytest
from fastapi import HTTPException
from PIL import Image
from sqlalchemy import select
from starlette.datastructures import UploadFile as StarletteUploadFile
from starlette.types import Scope

from core.request_limits import (
    MAX_LISTING_REQUEST_BODY_SIZE,
    ListingBodySizeLimitMiddleware,
)
from models.rate_limit_bucket import RateLimitBucket
from schemas.listings import ListingCreate
from services.cloudinary_service import (
    MAX_IMAGE_PIXELS,
    MAX_IMAGE_SIZE,
    upload_listing_image,
)
from services.listing_services import create_listing
from services.rate_limiter import consume_rate_limit


def make_png(width: int = 20, height: int = 20) -> bytes:
    output = io.BytesIO()
    Image.new("RGB", (width, height), color=(50, 120, 80)).save(output, format="PNG")
    return output.getvalue()


class OversizedImageStub:
    format = "PNG"
    width = MAX_IMAGE_PIXELS + 1
    height = 1

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return None

    def verify(self):
        return None


@pytest.mark.asyncio
async def test_image_format_is_detected_from_bytes_not_browser_mime():
    image_bytes = make_png()
    file = StarletteUploadFile(
        io.BytesIO(image_bytes),
        filename="item.png",
        headers={"content-type": "image/jpeg"},
    )
    with patch(
        "services.cloudinary_service.cloudinary.uploader.upload",
        return_value={"secure_url": "https://example.test/item.png", "public_id": "item"},
    ) as upload:
        await upload_listing_image(file)

    uploaded_bytes = upload.call_args.args[0].getvalue()
    with Image.open(io.BytesIO(uploaded_bytes)) as uploaded_image:
        assert uploaded_image.format == "PNG"


@pytest.mark.asyncio
async def test_unsupported_actual_image_format_is_rejected():
    output = io.BytesIO()
    Image.new("RGB", (20, 20)).save(output, format="GIF")
    file = StarletteUploadFile(
        io.BytesIO(output.getvalue()),
        filename="item.gif",
        headers={"content-type": "image/png"},
    )
    with (
        patch("services.cloudinary_service.cloudinary.uploader.upload") as upload,
        pytest.raises(HTTPException) as error,
    ):
        await upload_listing_image(file)
    assert error.value.status_code == 415
    upload.assert_not_called()


@pytest.mark.asyncio
async def test_exif_orientation_is_applied_before_cloudinary_upload():
    output = io.BytesIO()
    source_image = Image.new("RGB", (20, 10), color=(50, 120, 80))
    exif = source_image.getexif()
    exif[274] = 6
    source_image.save(output, format="JPEG", exif=exif)
    file = StarletteUploadFile(
        io.BytesIO(output.getvalue()),
        filename="rotated.jpg",
        headers={"content-type": "image/jpeg"},
    )
    with patch(
        "services.cloudinary_service.cloudinary.uploader.upload",
        return_value={"secure_url": "https://example.test/rotated.jpg", "public_id": "rotated"},
    ) as upload:
        await upload_listing_image(file)

    uploaded_bytes = upload.call_args.args[0].getvalue()
    with Image.open(io.BytesIO(uploaded_bytes)) as uploaded_image:
        assert uploaded_image.size == (10, 20)
        assert uploaded_image.getexif().get(274) is None


@pytest.mark.asyncio
async def test_png_transparency_is_preserved_before_cloudinary_upload():
    output = io.BytesIO()
    Image.new("RGBA", (20, 20), color=(50, 120, 80, 40)).save(
        output,
        format="PNG",
    )
    file = StarletteUploadFile(
        io.BytesIO(output.getvalue()),
        filename="transparent.png",
        headers={"content-type": "image/png"},
    )
    with patch(
        "services.cloudinary_service.cloudinary.uploader.upload",
        return_value={"secure_url": "https://example.test/transparent.png", "public_id": "transparent"},
    ) as upload:
        await upload_listing_image(file)

    uploaded_bytes = upload.call_args.args[0].getvalue()
    with Image.open(io.BytesIO(uploaded_bytes)) as uploaded_image:
        assert uploaded_image.mode == "RGBA"
        assert uploaded_image.getpixel((0, 0))[3] == 40


@pytest.mark.asyncio
async def test_malformed_image_is_rejected_before_cloudinary_upload():
    file = StarletteUploadFile(
        io.BytesIO(b"not an image"),
        filename="item.png",
        headers={"content-type": "image/png"},
    )
    with (
        patch("services.cloudinary_service.cloudinary.uploader.upload") as upload,
        pytest.raises(HTTPException) as error,
    ):
        await upload_listing_image(file)
    assert error.value.status_code == 400
    upload.assert_not_called()


@pytest.mark.asyncio
async def test_oversized_image_dimensions_are_rejected():
    file = StarletteUploadFile(
        io.BytesIO(make_png()),
        filename="large.png",
        headers={"content-type": "image/png"},
    )
    with (
        patch("services.cloudinary_service.Image.open", return_value=OversizedImageStub()),
        patch("services.cloudinary_service.cloudinary.uploader.upload") as upload,
        pytest.raises(HTTPException) as error,
    ):
        await upload_listing_image(file)
    assert error.value.status_code == 413
    upload.assert_not_called()


@pytest.mark.asyncio
async def test_decompression_bomb_warning_is_rejected():
    image_bytes = make_png()
    file = StarletteUploadFile(
        io.BytesIO(image_bytes),
        filename="bomb.png",
        headers={"content-type": "image/png"},
    )
    with patch("services.cloudinary_service.Image.open") as image_open:
        image_open.side_effect = Image.DecompressionBombWarning("bomb")
        with pytest.raises(HTTPException) as error:
            await upload_listing_image(file)
    assert error.value.status_code == 413


@pytest.mark.asyncio
async def test_per_file_limit_is_enforced():
    file = StarletteUploadFile(
        io.BytesIO(b"x" * (MAX_IMAGE_SIZE + 1)),
        filename="large.png",
        headers={"content-type": "image/png"},
    )
    with (
        patch("services.cloudinary_service.cloudinary.uploader.upload") as upload,
        pytest.raises(HTTPException) as error,
    ):
        await upload_listing_image(file)
    assert error.value.status_code == 413
    upload.assert_not_called()


@pytest.mark.asyncio
async def test_listing_body_limit_rejects_stream_before_multipart_parser():
    downstream_called = False
    sent = []

    async def downstream(scope, receive, send):
        nonlocal downstream_called
        downstream_called = True

    chunks = iter(
        [
            {
                "type": "http.request",
                "body": b"x" * (MAX_LISTING_REQUEST_BODY_SIZE // 2),
                "more_body": True,
            },
            {
                "type": "http.request",
                "body": b"x" * (MAX_LISTING_REQUEST_BODY_SIZE // 2 + 1),
                "more_body": False,
            },
        ]
    )

    async def receive():
        return next(chunks)

    async def send(message):
        sent.append(message)

    scope: Scope = {
        "type": "http",
        "method": "POST",
        "path": "/listings/",
        "headers": [],
    }
    await ListingBodySizeLimitMiddleware(downstream)(scope, receive, send)
    assert not downstream_called
    assert sent[0]["status"] == 413


@pytest.mark.asyncio
async def test_listing_body_limit_rejects_large_content_length_without_reading():
    downstream_called = False
    receive_called = False
    sent = []

    async def downstream(scope, receive, send):
        nonlocal downstream_called
        downstream_called = True

    async def receive():
        nonlocal receive_called
        receive_called = True
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message):
        sent.append(message)

    scope: Scope = {
        "type": "http",
        "method": "POST",
        "path": "/listings/",
        "headers": [
            (
                b"content-length",
                str(MAX_LISTING_REQUEST_BODY_SIZE + 1).encode("ascii"),
            )
        ],
    }
    await ListingBodySizeLimitMiddleware(downstream)(scope, receive, send)
    assert not downstream_called
    assert not receive_called
    assert sent[0]["status"] == 413


def test_rate_limit_state_is_persisted_in_shared_database(db_session):
    os.environ["RATE_LIMIT_HASH_SECRET"] = "test-rate-limit-key"
    assert consume_rate_limit(
        db_session,
        action="test-action",
        identifier="account-a",
        limit=1,
        window_seconds=60,
    )
    assert not consume_rate_limit(
        db_session,
        action="test-action",
        identifier="account-a",
        limit=1,
        window_seconds=60,
    )
    rows = db_session.scalars(select(RateLimitBucket)).all()
    assert len(rows) == 1
    assert "account-a" not in rows[0].key


def test_login_rate_limit_returns_429_after_account_threshold(client, db_session):
    from services.rate_limiter import enforce_rate_limits

    for _ in range(10):
        enforce_rate_limits(
            db_session,
            "login",
            ("security-test@example.com", 10, 300),
        )

    response = client.post(
        "/auth/login",
        json={"email": "security-test@example.com", "password": "correct-password"},
    )
    assert response.status_code == 429


@pytest.mark.asyncio
@pytest.mark.parametrize("image_count", [0, 4])
async def test_listing_service_rejects_image_counts_outside_one_to_three(image_count):
    seller = type("Seller", (), {"college_id": None})()
    image_items = [object() for _ in range(image_count)]
    with pytest.raises(HTTPException) as error:
        await create_listing(
            db=None,
            seller=seller,
            listing_data=ListingCreate(title="Valid item", description="A detailed description"),
            images=image_items,
        )
    assert error.value.status_code == 422
