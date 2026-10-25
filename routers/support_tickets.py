from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from core.dependencies import get_current_user
from db.dependencies import get_db
from models.support_ticket import SupportTicket
from schemas.auth import UserProfile
from schemas.support_tickets import (
    SupportTicketCreate,
    SupportTicketResponse,
)
from services.rate_limiter import enforce_rate_limits


router = APIRouter(prefix="/support/tickets", tags=["Support Tickets"])


def require_student(
    current_user: UserProfile = Depends(get_current_user),
) -> UserProfile:
    if current_user.role != "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Student access required",
        )
    return current_user


@router.post(
    "",
    response_model=SupportTicketResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_support_ticket(
    data: SupportTicketCreate,
    current_user: UserProfile = Depends(require_student),
    db: Session = Depends(get_db),
):
    enforce_rate_limits(
        db,
        "support-ticket-create",
        (str(current_user.id), 5, 3600),
    )
    ticket = SupportTicket(user_id=current_user.id, **data.model_dump())
    try:
        db.add(ticket)
        db.commit()
        db.refresh(ticket)
    except Exception:
        db.rollback()
        raise
    return ticket


@router.get("", response_model=list[SupportTicketResponse])
def get_my_support_tickets(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: UserProfile = Depends(require_student),
    db: Session = Depends(get_db),
):
    return db.scalars(
        select(SupportTicket)
        .where(SupportTicket.user_id == current_user.id)
        .order_by(SupportTicket.created_at.desc(), SupportTicket.id.desc())
        .offset(offset)
        .limit(limit)
    ).all()


@router.get("/{ticket_id}", response_model=SupportTicketResponse)
def get_my_support_ticket(
    ticket_id: UUID,
    current_user: UserProfile = Depends(require_student),
    db: Session = Depends(get_db),
):
    ticket = db.scalar(
        select(SupportTicket).where(
            SupportTicket.id == ticket_id,
            SupportTicket.user_id == current_user.id,
        )
    )
    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Support ticket not found",
        )
    return ticket