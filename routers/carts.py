from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from core.dependencies import get_current_user
from db.dependencies import get_db
from schemas.auth import UserProfile
from schemas.cart import CartItemCreate, CartResponse
from services.cart_services import (
    add_cart_item,
    clear_cart,
    get_cart,
    remove_cart_item,
)


router = APIRouter(
    prefix="/cart",
    tags=["Cart"],
)


@router.get("", response_model=CartResponse)
def get_cart_endpoint(
    db: Session = Depends(get_db),
    current_user: UserProfile = Depends(get_current_user),
):
    return get_cart(db=db, user_id=current_user.id)


@router.post("/items", response_model=CartResponse)
def add_cart_item_endpoint(
    item_data: CartItemCreate,
    db: Session = Depends(get_db),
    current_user: UserProfile = Depends(get_current_user),
):
    return add_cart_item(
        db=db,
        user_id=current_user.id,
        listing_id=item_data.listing_id,
    )


@router.delete("/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_cart_item_endpoint(
    item_id: UUID,
    db: Session = Depends(get_db),
    current_user: UserProfile = Depends(get_current_user),
):
    remove_cart_item(
        db=db,
        user_id=current_user.id,
        item_id=item_id,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def clear_cart_endpoint(
    db: Session = Depends(get_db),
    current_user: UserProfile = Depends(get_current_user),
):
    clear_cart(db=db, user_id=current_user.id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)