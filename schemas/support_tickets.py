from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


TicketCategory = Literal[
    "account",
    "listing",
    "college",
    "technical",
    "safety",
    "other",
]
TicketStatus = Literal["open", "in_progress", "resolved", "closed"]
TicketPriority = Literal["low", "normal", "high", "urgent"]


class SupportTicketCreate(BaseModel):
    subject: str = Field(min_length=5, max_length=200)
    category: TicketCategory = "other"
    description: str = Field(min_length=10, max_length=10000)
    related_listing_id: UUID | None = None

    @field_validator("subject", "description")
    @classmethod
    def strip_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be empty")
        return value


class SupportTicketResponse(BaseModel):
    id: UUID
    ticket_number: int
    user_id: UUID
    assigned_admin_id: UUID | None
    related_listing_id: UUID | None
    subject: str
    category: str
    description: str
    priority: str
    status: str
    resolution_summary: str | None
    resolved_by: UUID | None
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None

    model_config = ConfigDict(from_attributes=True)


class SupportTicketStudentResponse(BaseModel):
    id: UUID
    full_name: str
    email: str
    college_id: UUID | None

    model_config = ConfigDict(from_attributes=True)


class AdminSupportTicketResponse(SupportTicketResponse):
    student: SupportTicketStudentResponse


class SupportTicketStatusUpdate(BaseModel):
    status: TicketStatus
    resolution_summary: str | None = Field(default=None, max_length=10000)


class SupportTicketPriorityUpdate(BaseModel):
    priority: TicketPriority