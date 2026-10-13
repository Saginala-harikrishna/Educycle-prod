
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from db.dependencies import get_db
from models.college import College
from schemas.colleges import CollegeResponse

router = APIRouter(
    prefix="/colleges",
    tags=["Colleges"],
)


@router.get("/", response_model=list[CollegeResponse])
def get_colleges(db: Session = Depends(get_db)):
    colleges = (
        db.query(College)
        .order_by(College.name.asc())
        .all()
    )

    return colleges
