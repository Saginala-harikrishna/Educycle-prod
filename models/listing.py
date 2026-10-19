from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql.expression import text

from db.base import Base

if TYPE_CHECKING:
    from models.category import Category
    from models.college import College
    from models.listing_image import ListingImage
    from models.users import User


class Listing(Base):
    __tablename__ = "listings"
    __table_args__ = (
        CheckConstraint("price >= 0", name="ck_listings_price"),
        CheckConstraint("listing_type IN ('sale', 'free')", name="ck_listings_listing_type"),
        CheckConstraint(
            "item_condition IN ('new', 'like_new', 'good', 'fair')",
            name="ck_listings_item_condition",
        ),
        CheckConstraint(
            "status IN ('draft', 'active', 'reserved', 'sold', 'removed','Flagged')",
            name="ck_listings_status",
        ),
        CheckConstraint(
            "listing_type <> 'free' OR price = 0",
            name="ck_listings_free_price",
        ),
        Index("idx_listings_college_status", "college_id", "status"),
        Index("idx_listings_seller", "seller_id"),
        Index("idx_listings_category", "category_id"),
        Index("idx_listings_created_at", text("created_at DESC")),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()"),
    )
    seller_id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    college_id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("colleges.id", ondelete="RESTRICT"),
        nullable=False,
    )
    category_id: Mapped[uuid.UUID | None] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("categories.id", ondelete="SET NULL"),
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    price: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        nullable=False,
        server_default=text("0"),
    )
    listing_type: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        server_default="sale",
    )
    item_condition: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        server_default="good",
    )
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        server_default="draft",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    sold_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    seller: Mapped[User] = relationship(back_populates="listings")
    college: Mapped[College] = relationship(back_populates="listings")
    category: Mapped[Category | None] = relationship(back_populates="listings")
    images: Mapped[list[ListingImage]] = relationship(back_populates="listing")
