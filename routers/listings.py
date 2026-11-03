
from decimal import Decimal
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    Response,
    UploadFile,
    status,
)
from pydantic import ValidationError
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from core.dependencies import get_current_user
from db.dependencies import get_db
from schemas.auth import UserProfile
from schemas.listings import (
    ItemCondition,
    ListingCreate,
    ListingResponse,
    ListingType,
    ListingUpdate,
)
from services.listing_services import (
    create_listing,
    delete_listing,
    get_listing,
    get_listings,
    get_my_listings,
    mark_listing_as_sold,
    update_listing,
)
from services.rate_limiter import enforce_rate_limits

router = APIRouter(
    prefix="/listings",
    tags=["Listings"],
)


@router.post(
    "/",
    response_model=ListingResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_listing_endpoint(
    title: str = Form(..., min_length=3, max_length=200),
    description: str = Form(..., min_length=1, max_length=5000),
    price: Decimal = Form(Decimal("0.00"), ge=0),
    listing_type: str = Form("sale"),
    item_condition: str = Form("good"),
    category_id: UUID | None = Form(None),
    images: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
    current_user: UserProfile = Depends(get_current_user),
):
    await run_in_threadpool(
        enforce_rate_limits,
        db,
        "listing-create",
        (str(current_user.id), 10, 3600),
    )
    # Only students can create listings.
    if current_user.role != "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only student accounts can create listings.",
        )

    # Validate listing fields using the existing Pydantic schema.
    try:
        listing_data = ListingCreate(
            title=title,
            description=description,
            price=price,
            listing_type=listing_type,
            item_condition=item_condition,
            category_id=category_id,
        )
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=exc.errors(include_context=False),
        ) from exc

    return await create_listing(
        db=db,
        seller=current_user,
        listing_data=listing_data,
        images=images,
    )


@router.get("/", response_model=list[ListingResponse])
def get_listings_endpoint(
    college_id: UUID | None = None,
    category_id: UUID | None = None,
    listing_type: ListingType | None = None,
    item_condition: ItemCondition | None = None,
    search: str | None = Query(None, min_length=1, max_length=200),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: UserProfile = Depends(get_current_user),
):
    return get_listings(
        db=db,
        exclude_seller_id=current_user.id,
        college_id=college_id,
        category_id=category_id,
        listing_type=listing_type,
        item_condition=item_condition,
        search=search,
        limit=limit,
        offset=offset,
    )


@router.get("/me", response_model=list[ListingResponse])
def get_my_listings_endpoint(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    status_filter: str | None = Query(None),
    db: Session = Depends(get_db),
    current_user: UserProfile = Depends(get_current_user),
):
    return get_my_listings(
        db=db,
        seller_id=current_user.id,
        limit=limit,
        offset=offset,
        status_filter=status_filter,
    )


@router.get("/me/sold", response_model=list[ListingResponse])
def get_my_sold_listings_endpoint(
    db: Session = Depends(get_db),
    current_user: UserProfile = Depends(get_current_user),
):
    return get_my_listings(
        db=db,
        seller_id=current_user.id,
        status_filter="sold",
        limit=100,
        offset=0,
    )


@router.post(
    "/{listing_id}/mark-sold",
    response_model=ListingResponse,
)
def mark_listing_as_sold_endpoint(
    listing_id: UUID,
    db: Session = Depends(get_db),
    current_user: UserProfile = Depends(get_current_user),
):
    return mark_listing_as_sold(
        db=db,
        listing_id=listing_id,
        seller_id=current_user.id,
    )


@router.get("/{listing_id}", response_model=ListingResponse)
def get_listing_endpoint(
    listing_id: UUID,
    db: Session = Depends(get_db),
    current_user: UserProfile = Depends(get_current_user),
):
    return get_listing(
        db=db,
        listing_id=listing_id,
        viewer_id=current_user.id,
    )


@router.patch("/{listing_id}", response_model=ListingResponse)
def update_listing_endpoint(
    listing_id: UUID,
    listing_data: ListingUpdate,
    db: Session = Depends(get_db),
    current_user: UserProfile = Depends(get_current_user),
):
    return update_listing(
        db=db,
        listing_id=listing_id,
        seller_id=current_user.id,
        listing_data=listing_data,
    )


@router.delete("/{listing_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_listing_endpoint(
    listing_id: UUID,
    db: Session = Depends(get_db),
    current_user: UserProfile = Depends(get_current_user),
):
    delete_listing(
        db=db,
        listing_id=listing_id,
        seller_id=current_user.id,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
