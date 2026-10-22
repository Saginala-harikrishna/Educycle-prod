from typing import Literal
from uuid import UUID
from decimal import Decimal
from datetime import datetime

from pydantic import AliasPath, BaseModel, ConfigDict, Field


class AdminDashboardResponse(BaseModel):
    number_of_users: int
    number_of_colleges: int
    number_of_listings: int
    number_of_reports: int
    sold_value: Decimal


class AdminUserResponse(BaseModel):
    id: UUID
    full_name: str
    email: str
    college_name: str | None = Field(
        default=None,
        validation_alias=AliasPath("college", "name"),
    )
    role: str
    status: str

    model_config = ConfigDict(from_attributes=True)


class UserStatusUpdate(BaseModel):
    status: Literal["active", "suspended", "deactivated"]


class AdminReportResponse(BaseModel):
    id: UUID
    reporter_id: UUID
    reporter_name: str
    reporter_email: str
    listing_id: UUID
    listing_title: str
    listing_status: str
    listing_seller_name: str
    reason: str
    details: str | None
    status: Literal["pending", "reviewing", "resolved", "dismissed"]
    created_at: datetime
    resolved_at: datetime | None


class ReportStatusUpdate(BaseModel):
    status: Literal["pending", "reviewing", "resolved", "dismissed"]


class CollegeCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    short_name: str | None = Field(default=None, max_length=50)
    city: str = Field(min_length=1, max_length=100)
    state: str = Field(min_length=1, max_length=100)
    address: str | None = None