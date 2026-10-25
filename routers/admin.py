
from uuid import UUID
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from core.admin_dependencies import require_admin
from core.reference_cache import invalidate_reference_cache
from db.dependencies import get_db
from models.users import User
from models.college import College
from models.category import Category
from models.listing import Listing
from models.support_ticket import SupportTicket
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
from schemas.support_tickets import (
    AdminSupportTicketResponse,
    SupportTicketPriorityUpdate,
    SupportTicketResponse,
    SupportTicketStatusUpdate,
    SupportTicketStudentResponse,
)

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

    total_users = select(func.count()).select_from(User).scalar_subquery()
    total_colleges = select(func.count()).select_from(College).scalar_subquery()
    total_listings = (
        select(func.count())
        .select_from(Listing)
        .where(Listing.status == "active")
        .scalar_subquery()
    )
    total_reports = select(func.count()).select_from(SupportTicket).scalar_subquery()
    sold_value = (
        select(func.coalesce(func.sum(Listing.price), 0))
        .where(Listing.status == "sold")
        .scalar_subquery()
    )

    totals = db.execute(
        select(
            total_users,
            total_colleges,
            total_listings,
            total_reports,
            sold_value,
        )
    ).one()

    return {
        "number_of_users": totals[0],
        "number_of_colleges": totals[1],
        "number_of_listings": totals[2],
        "number_of_reports": totals[3],
        "sold_value": totals[4],
    }

@router.get("/users", response_model=list[AdminUserResponse])
def get_all_users(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Return a list of all users in the system."""

    return db.scalars(
        select(User)
        .options(selectinload(User.college))
        .order_by(User.full_name, User.email, User.college_id, User.id)
        .offset(offset)
        .limit(limit)
    ).all()


@router.get("/reports", response_model=list[AdminSupportTicketResponse])
def get_admin_reports(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        select(SupportTicket, User)
        .join(User, User.id == SupportTicket.user_id)
        .order_by(SupportTicket.created_at.desc(), SupportTicket.id.desc())
        .offset(offset)
        .limit(limit)
    ).all()
    return [_admin_support_ticket_response(ticket, user) for ticket, user in rows]


@router.get(
    "/reports/{ticket_id}",
    response_model=AdminSupportTicketResponse,
)
def get_admin_report_detail(
    ticket_id: UUID,
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    row = db.execute(
        select(SupportTicket, User)
        .join(User, User.id == SupportTicket.user_id)
        .where(SupportTicket.id == ticket_id)
    ).one_or_none()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Support request not found",
        )
    return _admin_support_ticket_response(*row)


@router.patch(
    "/reports/{ticket_id}/status",
    response_model=AdminSupportTicketResponse,
)
def update_report_status(
    ticket_id: UUID,
    data: SupportTicketStatusUpdate,
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ticket = db.get(SupportTicket, ticket_id)
    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Support ticket not found",
        )

    ticket.status = data.status
    if data.status in {"resolved", "closed"}:
        ticket.resolution_summary = data.resolution_summary
        ticket.resolved_by = current_admin.id
        ticket.resolved_at = datetime.now(timezone.utc)
    else:
        ticket.resolution_summary = None
        ticket.resolved_by = None
        ticket.resolved_at = None

    try:
        db.commit()
        db.refresh(ticket)
    except Exception:
        db.rollback()
        raise

    user = db.get(User, ticket.user_id)
    return _admin_support_ticket_response(ticket, user)

@router.patch("/users/{user_id}/status", response_model=AdminUserResponse)
def update_user_status(
    user_id: UUID,
    data: UserStatusUpdate,
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Update the status of a user (active, suspended, deactivated)."""

    user = db.scalar(
        select(User)
        .options(selectinload(User.college))
        .where(User.id == user_id)
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    if user.status != data.status:
        user.status = data.status
        user.token_version += 1
    db.commit()
    return db.scalars(
        select(User)
        .options(selectinload(User.college))
        .where(User.id == user_id)
    ).one()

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

    invalidate_reference_cache("colleges")
    return None


@router.get(
    "/listings",
    response_model=list[ListingResponse],
)
def get_admin_listings(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Return active listings across all campuses for admin review."""

    return db.scalars(
        select(Listing)
        .options(
            selectinload(Listing.images),
            selectinload(Listing.seller),
            selectinload(Listing.college),
            selectinload(Listing.category),
        )
        .where(Listing.status == "active")
        .order_by(Listing.created_at.desc(), Listing.id.desc())
        .offset(offset)
        .limit(limit)
    ).all()


@router.get(
    "/flagged-listings",
    response_model=list[ListingResponse],
)
def get_flagged_items(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Return a list of all flagged listings in the system."""

    return db.scalars(
        select(Listing)
        .options(
            selectinload(Listing.images),
            selectinload(Listing.seller),
            selectinload(Listing.college),
            selectinload(Listing.category),
        )
        .where(Listing.status == "Flagged")
        .order_by(Listing.updated_at.desc(), Listing.id.desc())
        .offset(offset)
        .limit(limit)
    ).all()

@router.get(
    "/sold-listings",
    response_model=list[ListingResponse],
)
def get_sold_items(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Return a list of all sold listings in the system."""

    return db.scalars(
        select(Listing)
        .options(
            selectinload(Listing.images),
            selectinload(Listing.seller),
            selectinload(Listing.college),
            selectinload(Listing.category),
        )
        .where(Listing.status == "sold")
        .order_by(Listing.updated_at.desc(), Listing.id.desc())
        .offset(offset)
        .limit(limit)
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

@router.patch(
        "/listings/{listing_id}",
        status_code=status.HTTP_204_NO_CONTENT,
)
def unflagging_listing(
    listing_id: UUID,
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Allow an admin to unflag a listing."""

    listing = db.get(Listing, listing_id)
    if listing is None or listing.status != "Flagged":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing not found or not flagged.",
        )

    try:
        listing.status = "active"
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

    invalidate_reference_cache("colleges")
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

    invalidate_reference_cache("categories")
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

    invalidate_reference_cache("categories")
    return category


def _admin_support_ticket_response(ticket: SupportTicket, user: User):
    ticket_data = SupportTicketResponse.model_validate(ticket).model_dump()
    ticket_data["student"] = SupportTicketStudentResponse.model_validate(
        user
    ).model_dump()
    return AdminSupportTicketResponse.model_validate(ticket_data)


@router.get(
    "/support/tickets",
    response_model=list[AdminSupportTicketResponse],
)
def get_all_support_tickets(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        select(SupportTicket, User)
        .join(User, User.id == SupportTicket.user_id)
        .order_by(SupportTicket.created_at.desc(), SupportTicket.id.desc())
        .offset(offset)
        .limit(limit)
    ).all()
    return [_admin_support_ticket_response(ticket, user) for ticket, user in rows]


@router.get(
    "/support/tickets/{ticket_id}",
    response_model=AdminSupportTicketResponse,
)
def get_support_ticket_for_admin(
    ticket_id: UUID,
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    row = db.execute(
        select(SupportTicket, User)
        .join(User, User.id == SupportTicket.user_id)
        .where(SupportTicket.id == ticket_id)
    ).one_or_none()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Support ticket not found",
        )
    return _admin_support_ticket_response(*row)


@router.patch(
    "/support/tickets/{ticket_id}/status",
    response_model=AdminSupportTicketResponse,
)
def update_support_ticket_status(
    ticket_id: UUID,
    data: SupportTicketStatusUpdate,
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ticket = db.get(SupportTicket, ticket_id)
    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Support ticket not found",
        )

    ticket.status = data.status
    if data.status in {"resolved", "closed"}:
        ticket.resolution_summary = data.resolution_summary
        ticket.resolved_by = current_admin.id
        ticket.resolved_at = datetime.now(timezone.utc)
    else:
        ticket.resolution_summary = None
        ticket.resolved_by = None
        ticket.resolved_at = None

    try:
        db.commit()
        db.refresh(ticket)
    except Exception:
        db.rollback()
        raise

    user = db.get(User, ticket.user_id)
    return _admin_support_ticket_response(ticket, user)


@router.patch(
    "/support/tickets/{ticket_id}/priority",
    response_model=AdminSupportTicketResponse,
)
def update_support_ticket_priority(
    ticket_id: UUID,
    data: SupportTicketPriorityUpdate,
    current_admin: UserProfile = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ticket = db.get(SupportTicket, ticket_id)
    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Support ticket not found",
        )

    ticket.priority = data.priority
    try:
        db.commit()
        db.refresh(ticket)
    except Exception:
        db.rollback()
        raise

    user = db.get(User, ticket.user_id)
    return _admin_support_ticket_response(ticket, user)

