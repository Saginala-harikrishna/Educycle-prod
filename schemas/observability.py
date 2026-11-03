from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class ObservabilityMeta(BaseModel):
    source: Literal["cloud_logging"] = "cloud_logging"
    available: bool
    partial: bool = False
    unavailable_reason: str | None = None
    window_start: datetime | None = None
    window_end: datetime | None = None


class RequestRecord(BaseModel):
    request_id: UUID
    timestamp: datetime
    method: str
    endpoint: str
    status_code: int
    duration_ms: float
    error_category: str | None = None
    slow: bool


class TimingSpan(BaseModel):
    timestamp: datetime
    stage: str
    duration_ms: float


class DatabaseEvent(BaseModel):
    timestamp: datetime
    request_id: UUID | None = None
    event: Literal[
        "database_slow_query",
        "database_error",
        "database_connection_invalidated",
    ]
    operation: str | None = None
    query_name: str | None = None
    duration_ms: float | None = None
    error_category: str | None = None
    sqlstate: str | None = None
    pool_size: int | None = None
    checked_out: int | None = None
    overflow: int | None = None


class RequestFilters(BaseModel):
    method: str | None = None
    endpoint: str | None = None
    status_code: int | None = None
    request_id: UUID | None = None


class RequestsResponse(ObservabilityMeta):
    items: list[RequestRecord]
    page_size: int
    next_page_token: str | None = None
    filters: RequestFilters


class RequestDetailResponse(ObservabilityMeta):
    request: RequestRecord | None = None
    spans: list[TimingSpan] = Field(default_factory=list)
    database_events: list[DatabaseEvent] = Field(default_factory=list)


class TrafficBucket(BaseModel):
    timestamp: datetime
    requests: int
    errors: int


class StatusCount(BaseModel):
    status_code: int
    count: int


class LatencySummary(BaseModel):
    average_ms: float | None = None
    p50_ms: float | None = None
    p95_ms: float | None = None
    p99_ms: float | None = None


class OverviewResponse(ObservabilityMeta):
    request_count: int | None = None
    successful_count: int | None = None
    failed_count: int | None = None
    slow_request_count: int | None = None
    sampled_request_count: int | None = None
    latency: LatencySummary
    traffic: list[TrafficBucket] = Field(default_factory=list)
    status_distribution: list[StatusCount] = Field(default_factory=list)
    recent_requests: list[RequestRecord] = Field(default_factory=list)


class EndpointLatency(BaseModel):
    endpoint: str
    request_count: int
    average_ms: float
    p95_ms: float
    max_ms: float


class OperationTiming(BaseModel):
    stage: str
    count: int
    average_ms: float
    p95_ms: float
    max_ms: float


class PerformanceResponse(ObservabilityMeta):
    sampled_request_count: int | None = None
    latency: LatencySummary
    slow_endpoints: list[EndpointLatency] = Field(default_factory=list)
    operation_timings: list[OperationTiming] = Field(default_factory=list)


class ErrorGroup(BaseModel):
    endpoint: str | None = None
    status_code: int | None = None
    error_category: str | None = None
    count: int


class ErrorRecord(BaseModel):
    timestamp: datetime
    request_id: UUID | None = None
    method: str | None = None
    endpoint: str | None = None
    status_code: int | None = None
    error_category: str


class ErrorsResponse(ObservabilityMeta):
    error_count: int | None = None
    by_endpoint: list[ErrorGroup] = Field(default_factory=list)
    by_status: list[ErrorGroup] = Field(default_factory=list)
    items: list[ErrorRecord] = Field(default_factory=list)


class DatabaseResponse(ObservabilityMeta):
    slow_query_count: int | None = None
    error_count: int | None = None
    events: list[DatabaseEvent] = Field(default_factory=list)
    operation_timings: list[OperationTiming] = Field(default_factory=list)