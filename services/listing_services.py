
import logging
import time
from datetime import datetime, timezone
from decimal import Decimal
from typing import Sequence
from uuid import UUID

import cloudinary.uploader
from fastapi import HTTPException, UploadFile, status
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, selectinload
from starlette.concurrency import run_in_threadpool

from core import cloudinary_config  # noqa: F401
from core.logging_config import error_category
from models.category import Category
from models.college import College
from models.listing import Listing
from models.listing_image import ListingImage
from models.users import User
from schemas.auth import UserProfile
from schemas.listings import ListingCreate, ListingResponse, ListingUpdate
from services.cloudinary_service import upload_listing_image

logger = logging.getLogger(__name__)

MAX_LISTING_IMAGES = 3
MIN_LISTING_IMAGES = 1


async def _destroy_cloudinary_image(storage_key: str) -> bool:
    started = time.perf_counter()
    try:
        await run_in_threadpool(
            cloudinary.uploader.destroy,
            storage_key,
            resource_type="image",
        )
    except Exception as exc:  # noqa: BLE001
        logger.error(
            "cloudinary_operation_failed",
            extra={
                "event": "cloudinary_operation",
                "operation": "delete",
                "outcome": "failure",
                "duration_ms": round((time.perf_counter() - started) * 1000, 3),
                "error_category": error_category(exc),
            },
        )
        return False
    logger.info(
        "cloudinary_operation_succeeded",
        extra={
            "event": "cloudinary_operation",
            "operation": "delete",
            "outcome": "success",
            "duration_ms": round((time.perf_counter() - started) * 1000, 3),
        },
    )
    return True


def _validate_listing_references(
    db: Session,
    seller: UserProfile,
    listing_data: ListingCreate,
) -> None:
    try:
        college = db.get(College, seller.college_id)
        if college is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Your associated college could not be found.",
            )

        if listing_data.category_id is not None:
            category = db.get(Category, listing_data.category_id)
            if category is None or not category.is_active:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="The selected category does not exist or is inactive.",
                )
    finally:
        db.rollback()


def _persist_listing(
    db: Session,
    seller: UserProfile,
    listing_data: ListingCreate,
    uploaded_images: Sequence[dict],
) -> ListingResponse:
    try:
        listing = Listing(
            seller_id=seller.id,
            college_id=seller.college_id,
            category_id=listing_data.category_id,
            title=listing_data.title,
            description=listing_data.description,
            price=listing_data.price,
            listing_type=listing_data.listing_type,
            item_condition=listing_data.item_condition,
            status="active",
        )
        db.add(listing)
        db.flush()

        for index, image_result in enumerate(uploaded_images, start=1):
            db.add(
                ListingImage(
                    listing_id=listing.id,
                    image_url=image_result["image_url"],
                    storage_key=image_result["storage_key"],
                    sort_order=index,
                )
            )

        db.flush()
        persisted_listing = db.scalar(
            select(Listing)
            .options(
                selectinload(Listing.images),
                selectinload(Listing.seller),
                selectinload(Listing.college),
                selectinload(Listing.category),
            )
            .where(Listing.id == listing.id)
        )
        if persisted_listing is None:
            raise RuntimeError("Persisted listing could not be loaded.")

        response = ListingResponse.model_validate(persisted_listing)
        db.commit()
        return response
    except Exception:
        db.rollback()
        raise


async def create_listing(
    db: Session,
    seller: UserProfile,
    listing_data: ListingCreate,
    images: Sequence[UploadFile],
) -> ListingResponse:
    """Validate, upload sequentially, then persist listing and image references."""
    uploaded_images: list[dict] = []
    try:
        if not MIN_LISTING_IMAGES <= len(images) <= MAX_LISTING_IMAGES:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="A listing must contain between 1 and 3 images.",
            )

        if seller.college_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Add a college to your profile before creating a listing.",
            )

        await run_in_threadpool(
            _validate_listing_references,
            db,
            seller,
            listing_data,
        )

        for image in images:
            uploaded_images.append(await upload_listing_image(image))

        return await run_in_threadpool(
            _persist_listing,
            db,
            seller,
            listing_data,
            uploaded_images,
        )
    except BaseException:
        for image_result in uploaded_images:
            await _destroy_cloudinary_image(image_result["storage_key"])

        raise
    finally:
        for image in images:
            close = getattr(image, "close", None)
            if close is None:
                continue
            try:
                await close()
            except Exception as exc:
                logger.warning(
                    "uploaded_file_cleanup_failed",
                    extra={
                        "event": "file_cleanup",
                        "operation": "upload_file_close",
                        "outcome": "failure",
                        "error_category": error_category(exc),
                    },
                )


def get_listings(
    db: Session,
    exclude_seller_id: UUID | None = None,
    college_id: UUID | None = None,
    category_id: UUID | None = None,
    listing_type: str | None = None,
    item_condition: str | None = None,
    search: str | None = None,
    limit: int = 20,
    offset: int = 0,
) -> list[Listing]:
    # The marketplace must be scoped to the authenticated user's college.
    if exclude_seller_id is None:
        return []

    current_user = db.get(User, exclude_seller_id)
    # Fail closed when the user is missing or has no college assigned.
    if current_user is None or current_user.college_id is None:
        return []

    user_college_id = current_user.college_id
    statement = (
        select(Listing)
        .join(User, Listing.seller_id == User.id)
        .options(
            selectinload(Listing.images),
            selectinload(Listing.seller),
            selectinload(Listing.college),
            selectinload(Listing.category),
        )
        .where(
            Listing.status == "active",
            Listing.seller_id != exclude_seller_id,
            Listing.college_id == user_college_id,
            User.college_id == user_college_id,
        )
    )

    if college_id is not None:
        statement = statement.where(Listing.college_id == college_id)
    if category_id is not None:
        statement = statement.where(Listing.category_id == category_id)
    if listing_type is not None:
        statement = statement.where(Listing.listing_type == listing_type)
    if item_condition is not None:
        statement = statement.where(Listing.item_condition == item_condition)
    if search is not None:
        search_pattern = f"%{search.strip()}%"
        statement = statement.where(
            or_(
                Listing.title.ilike(search_pattern),
                Listing.description.ilike(search_pattern),
            )
        )

    statement = (
        statement.order_by(Listing.created_at.desc(), Listing.id.desc())
        .offset(offset)
        .limit(limit)
    )
    return list(db.scalars(statement).all())


def get_my_listings(
    db: Session,
    seller_id: UUID,
    limit: int = 20,
    offset: int = 0,
    status_filter: str | None = None,
) -> list[Listing]:
    allowed_statuses = {"draft", "active", "reserved", "sold"}
    if status_filter is not None and status_filter not in allowed_statuses:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Invalid listing status filter.",
        )

    statement = (
        select(Listing)
        .options(
            selectinload(Listing.images),
            selectinload(Listing.seller),
            selectinload(Listing.college),
            selectinload(Listing.category),
        )
        .where(
            Listing.seller_id == seller_id,
            Listing.status != "removed",
        )
    )
    if status_filter is not None:
        statement = statement.where(Listing.status == status_filter)

    statement = (
        statement.order_by(
            case(
                (Listing.status == "active", 0),
                (Listing.status == "sold", 1),
                else_=2,
            ),
            Listing.created_at.desc(),
            Listing.id.desc(),
        )
        .offset(offset)
        .limit(limit)
    )
    return list(db.scalars(statement).all())


def mark_listing_as_sold(
    db: Session,
    listing_id: UUID,
    seller_id: UUID,
) -> Listing:
    try:
        listing = db.scalar(
            select(Listing)
            .where(Listing.id == listing_id)
            .with_for_update()
        )
        if listing is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Listing not found",
            )
        if listing.seller_id != seller_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You cannot modify this listing",
            )
        if listing.status != "active":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only active listings can be marked as sold",
            )

        listing.status = "sold"
        listing.sold_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(listing)
        _ = listing.images
        return listing
    except Exception:
        db.rollback()
        raise


def get_listing(
    db: Session,
    listing_id: UUID,
    viewer_id: UUID | None = None,
) -> Listing:
    statement = (
        select(Listing)
        .options(
            selectinload(Listing.images),
            selectinload(Listing.seller),
            selectinload(Listing.college),
            selectinload(Listing.category),
        )
        .where(Listing.id == listing_id)
    )
    listing = db.scalar(statement)
    if (
        listing is None
        or listing.status == "removed"
        or (listing.status != "active" and listing.seller_id != viewer_id)
    ):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing not found.",
        )
    if listing.seller_id != viewer_id:
        viewer = db.get(User, viewer_id) if viewer_id is not None else None
        if (
            viewer is None
            or viewer.college_id is None
            or viewer.college_id != listing.college_id
            or listing.seller.college_id != listing.college_id
        ):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Listing not found.",
            )
    return listing


def update_listing(
    db: Session,
    listing_id: UUID,
    seller_id: UUID,
    listing_data: ListingUpdate,
) -> Listing:
    listing = db.get(Listing, listing_id)
    if listing is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing not found.",
        )
    if listing.seller_id != seller_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only update your own listings.",
        )
    if listing.status != "active":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only active listings can be updated.",
        )

    changes = listing_data.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="At least one listing field must be provided.",
        )

    for field in ("title", "price", "listing_type", "item_condition"):
        if field in changes and changes[field] is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"{field} cannot be null.",
            )

    category_id = changes.get("category_id")
    if "category_id" in changes and category_id is not None:
        category = db.get(Category, category_id)
        if category is None or not category.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The selected category does not exist or is inactive.",
            )

    new_type = changes.get("listing_type", listing.listing_type)
    new_price = changes.get("price", listing.price)
    if new_type == "free" and new_price != Decimal("0"):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Free listings must have a price of 0.",
        )

    for field, value in changes.items():
        setattr(listing, field, value)
    listing.updated_at = func.now()

    db.commit()
    db.refresh(listing)
    _ = listing.images
    return listing


def delete_listing(db: Session, listing_id: UUID, seller_id: UUID) -> None:
    listing = db.get(Listing, listing_id)
    if listing is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing not found.",
        )
    if listing.seller_id != seller_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only remove your own listings.",
        )
    if listing.status == "removed":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing not found.",
        )
    if listing.status != "active":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only active listings can be removed.",
        )

    listing.status = "removed"
    listing.updated_at = func.now()
    db.commit()
