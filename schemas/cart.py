from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import AliasPath, BaseModel, ConfigDict, Field, computed_field

from schemas.listings import ItemCondition, ListingImageResponse, ListingType


class CartItemCreate(BaseModel):
    listing_id: UUID


class CartListingResponse(BaseModel):
    id: UUID
    title: str
    description: str | None
    price: Decimal
    listing_type: ListingType
    item_condition: ItemCondition
    status: str
    category_name: str | None = Field(
        default=None,
        validation_alias=AliasPath("category", "name"),
    )
    college_name: str = Field(
        validation_alias=AliasPath("college", "name"),
    )
    images: list[ListingImageResponse]

    model_config = ConfigDict(from_attributes=True)


class CartItemResponse(BaseModel):
    id: UUID
    added_at: datetime
    listing: CartListingResponse

    model_config = ConfigDict(from_attributes=True)

    @computed_field
    @property
    def is_available(self) -> bool:
        return self.listing.status == "active"


class CartResponse(BaseModel):
    id: UUID
    items: list[CartItemResponse]

    model_config = ConfigDict(from_attributes=True)