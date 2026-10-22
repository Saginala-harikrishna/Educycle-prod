
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from db.dependencies import get_db
from core.reference_cache import get_reference_cache, set_reference_cache
from models.category import Category
from schemas.categories import CategoryResponse

router = APIRouter(prefix="/categories", tags=["Categories"])


@router.get("/", response_model=list[CategoryResponse])
def get_categories(
    db: Session = Depends(get_db),
):
    """Return all active categories."""
    cached: list[CategoryResponse] | None = get_reference_cache("categories")
    if cached is not None:
        return cached

    statement = (
        select(Category)
        .where(Category.is_active.is_(True))
        .order_by(Category.name.asc())
    )

    categories = [
        CategoryResponse.model_validate(category)
        for category in db.scalars(statement).all()
    ]
    set_reference_cache("categories", categories)
    return categories
