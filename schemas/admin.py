from typing import Literal
from uuid import UUID
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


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
    role: str
    status: str

    model_config = ConfigDict(from_attributes=True)


class UserStatusUpdate(BaseModel):
    status: Literal["active", "suspended", "deactivated"]


class CollegeCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    short_name: str | None = Field(default=None, max_length=50)
    city: str = Field(min_length=1, max_length=100)
    state: str = Field(min_length=1, max_length=100)
    address: str | None = None