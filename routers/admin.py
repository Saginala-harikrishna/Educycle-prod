
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from core.admin_dependencies import require_admin
from db.dependencies import get_db
from models.users import User
from models.college import College
from models.category import Category
from models.listing import Listing
from models.report import Report
from schemas.admin import (
    AdminDashboardResponse,
    AdminUserResponse,
    CollegeCreate,
    UserStatusUpdate,
)
from schemas.auth import UserProfile
from schemas.colleges import CollegeResponse
from schemas.categories import CategoryCreate, CategoryResponse
from schemas.listings import ListingResponse

router = APIRouter(
    prefix="/admin",
    tags=["Admin"],
)


@router.get("/me", response_model=UserProfile)
def get_admin_profile(
    current_admin: UserProfile = Depends(require_admin),
):
    """Return the currently authenticated admin's profile."""

    return current_admin



@router.get("/dashboard", response_model=AdminDashboardResponse)
def get_admin_dashboard(
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Return summary statistics for the admin dashboard."""

    total_users = db.scalar(
        select(func.count()).select_from(User)
    ) or 0

    total_colleges = db.scalar(
        select(func.count()).select_from(College)
    ) or 0

    total_listings = db.scalar(
        select(func.count()).select_from(Listing)
    ) or 0

    total_reports = db.scalar(
        select(func.count()).select_from(Report)
    ) or 0

    sold_value = db.scalar(
        select(func.coalesce(func.sum(Listing.price), 0))
        .where(Listing.status == "sold")
    ) or 0

    return {
        "number_of_users": total_users,
        "number_of_colleges": total_colleges,
        "number_of_listings": total_listings,
        "number_of_reports": total_reports,
        "sold_value": sold_value,
    }

@router.get("/users", response_model=list[AdminUserResponse])
def get_all_users(
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Return a list of all users in the system."""

    return db.scalars(select(User).order_by(User.full_name, User.email)).all()

@router.patch("/users/{user_id}/status", response_model=AdminUserResponse)
def update_user_status(
    user_id: UUID,
    data: UserStatusUpdate,
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Update the status of a user (active, suspended, deactivated)."""

    user = db.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    user.status = data.status
    db.commit()
    db.refresh(user)

    return {
        "id": str(user.id),
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "status": user.status,
    }

@router.delete(
    "/colleges/{college_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_college(
    college_id: UUID,
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Delete a college. Admin access is required."""
    college = db.get(College, college_id)
    if not college:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="College not found",
        )

    # Prevent deletion if users are registered under this college
    user_exists = db.scalar(
        select(User.id)
        .where(User.college_id == college_id)
        .limit(1)
    )
    if user_exists:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete this college because users are registered under it.",
        )

    # Prevent deletion if listings are associated with this college
    listing_exists = db.scalar(
        select(Listing.id)
        .where(Listing.college_id == college_id)
        .limit(1)
    )
    if listing_exists:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete this college because listings are associated with it.",
        )

    try:
        db.delete(college)
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete this college because related records depend on it.",
        ) from exc

    return None


@router.get(
    "/flagged-listings",
    response_model=list[ListingResponse],
)
def get_flagged_items(
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Return a list of all flagged listings in the system."""

    return db.scalars(
        select(Listing)
        .where(Listing.status == "Flagged")
        .order_by(Listing.updated_at.desc())
    ).all()

@router.get(
    "/sold-listings",
    response_model=list[ListingResponse],
)
def get_sold_items(
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Return a list of all sold listings in the system."""

    return db.scalars(
        select(Listing)
        .where(Listing.status == "sold")
        .order_by(Listing.updated_at.desc())
    ).all()


@router.delete(
    "/listings/{listing_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def admin_remove_listing(
    listing_id: UUID,
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Allow an admin to remove any listing without deleting its record."""

    listing = db.get(Listing, listing_id)
    if listing is None or listing.status == "Flagged":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing not found.",
        )

    try:
        listing.status = "Flagged"
        listing.updated_at = func.now()
        db.commit()
    except Exception:
        db.rollback()
        raise

    return None


@router.post(
    "/add-college",
    response_model=CollegeResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_college(
    college_data: CollegeCreate,
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Add a new college to the system."""

    college = College(**college_data.model_dump())
    try:
        db.add(college)
        db.commit()
        db.refresh(college)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A college with this name, city, and state already exists",
        ) from exc

    return college


@router.delete(
    "/categories/{category_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_category(
    category_id: UUID,
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Delete a category. Admin access is required."""

    category = db.get(Category, category_id)

    if not category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Category not found",
        )

    # Prevent deletion if listings use this category.
    listing_exists = db.scalar(
        select(Listing.id)
        .where(Listing.category_id == category_id)
        .limit(1)
    )

    if listing_exists:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Cannot delete this category because listings "
                "are associated with it. Remove or reassign those "
                "listings first."
            ),
        )

    # Prevent deletion if this category has child categories.
    child_exists = db.scalar(
        select(Category.id)
        .where(Category.parent_id == category_id)
        .limit(1)
    )

    if child_exists:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Cannot delete this category because it has "
                "subcategories. Delete or reassign them first."
            ),
        )

    try:
        db.delete(category)
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete this category because related records depend on it.",
        ) from exc

    return None

@router.post(
    "/categories",
    response_model=CategoryResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_category(
    category_data: CategoryCreate,
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Create a category. Admin access is required."""

    category = Category(
        name=category_data.name.strip(),
        slug=category_data.slug,
        parent_id=category_data.parent_id,
    )
    try:
        db.add(category)
        db.commit()
        db.refresh(category)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A category with this slug already exists.",
        ) from exc

    return category

