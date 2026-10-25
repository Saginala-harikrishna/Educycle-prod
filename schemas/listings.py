
from decimal import Decimal
from uuid import UUID
from datetime import datetime
from typing import Literal

from pydantic import (
    AliasPath,
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)


ListingType = Literal["sale", "free"]
ItemCondition = Literal["new", "like_new", "good", "fair"]

class ListingCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=1, max_length=5000)

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Description cannot be blank.")
        return value

    price: Decimal = Field(
        default=Decimal("0.00"),
        ge=0,
        max_digits=10,
        decimal_places=2,
    )

    listing_type: ListingType = "sale"
    item_condition: ItemCondition = "good"
    category_id: UUID | None = None

    @model_validator(mode="after")
    def validate_free_listing(self):
        if self.listing_type == "free" and self.price != Decimal("0"):
            raise ValueError("Free listings must have a price of 0.")
        return self


class ListingUpdate(BaseModel):
    title: str | None = Field(
        default=None,
        min_length=3,
        max_length=200,
    )
    description: str | None = Field(default=None, max_length=5000)

    price: Decimal | None = Field(
        default=None,
        ge=0,
        max_digits=10,
        decimal_places=2,
    )

    listing_type: ListingType | None = None
    item_condition: ItemCondition | None = None
    category_id: UUID | None = None

    model_config = ConfigDict(extra="forbid")


class ListingImageResponse(BaseModel):
    id: UUID
    image_url: str
    sort_order: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ListingResponse(BaseModel):
    id: UUID
    seller_id: UUID
    seller_name: str = Field(validation_alias=AliasPath("seller", "full_name"))
    seller_telegram_username: str | None = Field(
        default=None,
        validation_alias=AliasPath("seller", "telegram_username"),
    )
    college_id: UUID
    college_name: str = Field(validation_alias=AliasPath("college", "name"))
    category_id: UUID | None
    category_name: str | None = Field(
        default=None,
        validation_alias=AliasPath("category", "name"),
    )

    title: str
    description: str | None
    price: Decimal
    listing_type: ListingType
    item_condition: ItemCondition

    status: Literal[
        "draft", "active", "reserved", "sold", "removed", "Flagged"
    ]

    created_at: datetime
    updated_at: datetime
    sold_at: datetime | None

    images: list[ListingImageResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)
