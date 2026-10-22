
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from core.reference_cache import get_reference_cache, set_reference_cache
from db.dependencies import get_db
from models.college import College
from schemas.colleges import CollegeResponse

router = APIRouter(
    prefix="/colleges",
    tags=["Colleges"],
)


@router.get("/", response_model=list[CollegeResponse])
def get_colleges(db: Session = Depends(get_db)):
    cached: list[CollegeResponse] | None = get_reference_cache("colleges")
    if cached is not None:
        return cached

    colleges = [
        CollegeResponse.model_validate(college)
        for college in (
        db.query(College)
        .order_by(College.name.asc())
        .all()
        )
    ]

    set_reference_cache("colleges", colleges)
    return colleges
