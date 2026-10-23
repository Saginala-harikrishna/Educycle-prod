from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from models.cart import Cart
from models.cart_items import CartItem
from models.listing import Listing
from models.users import User


def _cart_statement():
    return (
        select(Cart)
        .options(
            selectinload(Cart.items)
            .selectinload(CartItem.listing)
            .selectinload(Listing.images),
            selectinload(Cart.items)
            .selectinload(CartItem.listing)
            .selectinload(Listing.category),
            selectinload(Cart.items)
            .selectinload(CartItem.listing)
            .selectinload(Listing.college),
        )
    )


def _get_or_create_cart(db: Session, user_id: UUID) -> Cart:
    cart = db.scalar(
        _cart_statement().where(Cart.user_id == user_id)
    )
    if cart is not None:
        return cart

    cart = Cart(user_id=user_id)
    db.add(cart)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        cart = db.scalar(
            _cart_statement().where(Cart.user_id == user_id)
        )
        if cart is None:
            raise
        return cart

    return db.scalar(
        _cart_statement().where(Cart.id == cart.id)
    )


def get_cart(db: Session, user_id: UUID) -> Cart:
    return _get_or_create_cart(db, user_id)


def add_cart_item(db: Session, user_id: UUID, listing_id: UUID) -> Cart:
    listing = db.scalar(
        select(Listing)
        .options(selectinload(Listing.seller))
        .where(Listing.id == listing_id)
    )
    if listing is None or listing.status != "active":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active listing not found.",
        )
    buyer = db.get(User, user_id)
    if (
        buyer is None
        or buyer.college_id is None
        or buyer.college_id != listing.college_id
        or listing.seller.college_id != listing.college_id
    ):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active listing not found.",
        )
    if listing.seller_id == user_id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You cannot add your own listing to your cart.",
        )

    cart = _get_or_create_cart(db, user_id)
    existing_item = db.scalar(
        select(CartItem).where(
            CartItem.cart_id == cart.id,
            CartItem.listing_id == listing_id,
        )
    )
    if existing_item is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This listing is already in your cart.",
        )

    db.add(CartItem(cart_id=cart.id, listing_id=listing_id))
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This listing is already in your cart.",
        ) from exc

    return get_cart(db, user_id)


def remove_cart_item(db: Session, user_id: UUID, item_id: UUID) -> None:
    item = db.scalar(
        select(CartItem)
        .join(Cart, Cart.id == CartItem.cart_id)
        .where(Cart.user_id == user_id, CartItem.id == item_id)
    )
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cart item not found.",
        )

    db.delete(item)
    db.commit()


def clear_cart(db: Session, user_id: UUID) -> None:
    cart = db.scalar(
        select(Cart).where(Cart.user_id == user_id)
    )
    if cart is None:
        return

    cart.items.clear()
    db.commit()