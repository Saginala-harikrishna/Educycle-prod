from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query

from core.admin_dependencies import require_admin
from schemas.observability import (
    DatabaseResponse,
    ErrorsResponse,
    OverviewResponse,
    PerformanceResponse,
    RequestDetailResponse,
    RequestsResponse,
)
from services import observability

router = APIRouter(
    prefix="/admin/observability",
    tags=["Admin Observability"],
    dependencies=[Depends(require_admin)],
)


@router.get("/overview", response_model=OverviewResponse)
def get_overview(
    minutes: int = Query(60, ge=5, le=1440),
):
    return observability.overview(minutes)


@router.get("/requests", response_model=RequestsResponse)
def get_requests(
    minutes: int = Query(60, ge=5, le=1440),
    limit: int = Query(50, ge=1, le=100),
    page_token: str | None = Query(None, max_length=4096),
    method: str | None = Query(None, max_length=12),
    endpoint: str | None = Query(None, max_length=200),
    status_code: int | None = Query(None, ge=100, le=599),
    request_id: UUID | None = None,
):
    try:
        filters = observability.validate_request_filters(
            method,
            endpoint,
            status_code,
            request_id,
        )
        return observability.list_requests(
            minutes=minutes,
            page_size=limit,
            page_token=page_token,
            filters=filters,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("/requests/{request_id}", response_model=RequestDetailResponse)
def get_request_detail(
    request_id: UUID,
    hours: int = Query(24, ge=1, le=168),
):
    return observability.request_detail(request_id, hours)


@router.get("/performance", response_model=PerformanceResponse)
def get_performance(
    minutes: int = Query(60, ge=5, le=1440),
):
    return observability.performance(minutes)


@router.get("/errors", response_model=ErrorsResponse)
def get_errors(
    minutes: int = Query(60, ge=5, le=1440),
):
    return observability.errors(minutes)


@router.get("/database", response_model=DatabaseResponse)
def get_database(
    minutes: int = Query(60, ge=5, le=1440),
):
    return observability.database(minutes)