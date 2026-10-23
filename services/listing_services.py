
import logging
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
from models.category import Category
from models.college import College
from models.listing import Listing
from models.listing_image import ListingImage
from models.users import User
from schemas.auth import UserProfile
from schemas.listings import ListingCreate, ListingUpdate
from services.cloudinary_service import upload_listing_image


logger = logging.getLogger(__name__)

MAX_LISTING_IMAGES = 3
MIN_LISTING_IMAGES = 1


async def create_listing(
    db: Session,
    seller: UserProfile,
    listing_data: ListingCreate,
    images: Sequence[UploadFile],
) -> Listing:
    """Create a listing and store its images in Cloudinary."""

    uploaded_images: list[dict] = []

    # 1. Validate the number of images before uploading anything.
    if not MIN_LISTING_IMAGES <= len(images) <= MAX_LISTING_IMAGES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="A listing must contain between 1 and 3 images.",
        )

    # 2. The seller must have a college associated with their profile.
    if seller.college_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Add a college to your profile before creating a listing.",
        )

    try:
        college = db.get(College, seller.college_id)

        if college is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Your associated college could not be found.",
            )

        # 3. Validate the category if one was supplied.
        if listing_data.category_id is not None:
            category = db.get(Category, listing_data.category_id)

            if category is None or not category.is_active:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="The selected category does not exist or is inactive.",
                )

                # Release the read transaction before waiting on remote image uploads.
                db.rollback()

        # 4. Upload images to Cloudinary.
        for image in images:
            result = await upload_listing_image(image)
            uploaded_images.append(result)

        # 5. Create the listing using trusted server-side identity.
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
        db.flush()  # Generate the listing ID before adding image records.

        # 6. Store each Cloudinary URL and storage key in PostgreSQL.
        for index, image_result in enumerate(uploaded_images, start=1):
            listing_image = ListingImage(
                listing_id=listing.id,
                image_url=image_result["image_url"],
                storage_key=image_result["storage_key"],
                sort_order=index,
            )
            db.add(listing_image)

        # 7. Commit the listing and all its image records together.
        db.commit()
        db.refresh(listing)

        # Load the images for the response.
        _ = listing.images

        return listing

    except Exception:
        db.rollback()

        # PostgreSQL and Cloudinary do not share a transaction.
        # Remove uploaded assets if the database operation fails.
        for image_result in uploaded_images:
            try:
                await run_in_threadpool(
                    cloudinary.uploader.destroy,
                    image_result["storage_key"],
                    resource_type="image",
                )
            except Exception:
                logger.exception(
                    "Could not clean up Cloudinary asset after listing failure."
                )

        raise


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
