from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
import math
import os
import re
import threading
import time
from collections import Counter, defaultdict
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

import google.auth
import requests
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import AuthorizedSession

from schemas.observability import (
    DatabaseEvent,
    EndpointLatency,
    ErrorGroup,
    ErrorRecord,
    LatencySummary,
    OperationTiming,
    RequestFilters,
    RequestRecord,
    StatusCount,
    TimingSpan,
    TrafficBucket,
)

logger = logging.getLogger(__name__)
MAX_AGGREGATE_REQUESTS = 5000
AGGREGATE_CACHE_SECONDS = 20
try:
    SLOW_REQUEST_MS = max(0.0, float(os.getenv("OBSERVABILITY_SLOW_REQUEST_MS", "1000")))
except ValueError:
    SLOW_REQUEST_MS = 1000.0
_FILTER_TOKEN = re.compile(r"^[A-Za-z0-9_{}./:-]{1,200}$")
_EVENT_FILTERS = {
    "requests": ['jsonPayload.event="http_request"'],
    "spans": ['jsonPayload.event="auth_stage_timing"'],
    "database": [
        'jsonPayload.event="database_slow_query"',
        'jsonPayload.event="database_error"',
        'jsonPayload.event="database_connection_invalidated"',
    ],
}
_ALLOWED_METHODS = {"GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"}
_SAFE_QUERY_NAMES = {
    "rate_limit_bucket_upsert",
    "rate_limit_bucket_cleanup",
    "auth_user_college_lookup",
    "auth_user_email_lookup",
    "other",
}


class ObservabilityUnavailable(Exception):
    def __init__(self, reason: str) -> None:
        self.reason = reason


def _utc_now() -> datetime:
    return datetime.now(UTC)


def _time_window(minutes: int) -> tuple[datetime, datetime]:
    end = _utc_now()
    return end - timedelta(minutes=minutes), end


def _format_timestamp(value: datetime) -> str:
    return value.isoformat(timespec="seconds").replace("+00:00", "Z")


def _get_runtime() -> tuple[str, str, Any]:
    service = os.getenv("OBSERVABILITY_CLOUD_RUN_SERVICE") or os.getenv("K_SERVICE")
    project = os.getenv("OBSERVABILITY_GCP_PROJECT") or os.getenv("GOOGLE_CLOUD_PROJECT")
    if not service:
        raise ObservabilityUnavailable("cloud_run_service_not_configured")
    if not re.fullmatch(r"[a-z][a-z0-9-]{0,62}", service):
        raise ObservabilityUnavailable("cloud_run_service_not_configured")

    try:
        credentials, detected_project = google.auth.default(
            scopes=["https://www.googleapis.com/auth/logging.read"]
        )
    except (GoogleAuthError, OSError):
        raise ObservabilityUnavailable("credentials_unavailable") from None

    project = project or detected_project
    if not project:
        raise ObservabilityUnavailable("gcp_project_not_configured")
    return project, service, AuthorizedSession(credentials)


def _close_session(session: Any) -> None:
    close = getattr(session, "close", None)
    if callable(close):
        close()


def _base_filter(project: str, service: str, start: datetime, end: datetime) -> str:
    return " AND ".join(
        (
            'resource.type="cloud_run_revision"',
            f'resource.labels.service_name="{service}"',
            f'timestamp >= "{_format_timestamp(start)}"',
            f'timestamp <= "{_format_timestamp(end)}"',
        )
    )


def _fetch_page(
    session: Any,
    project: str,
    filter_expression: str,
    *,
    page_size: int,
    page_token: str | None = None,
) -> tuple[list[dict[str, Any]], str | None]:
    body: dict[str, Any] = {
        "resourceNames": [f"projects/{project}"],
        "filter": filter_expression,
        "orderBy": "timestamp desc",
        "pageSize": page_size,
    }
    if page_token:
        body["pageToken"] = page_token
    try:
        response = session.post(
            "https://logging.googleapis.com/v2/entries:list",
            json=body,
            timeout=8,
        )
        if response.status_code == 403:
            raise ObservabilityUnavailable("permission_denied")
        if response.status_code in {401, 404}:
            raise ObservabilityUnavailable("logging_source_unavailable")
        response.raise_for_status()
        payload = response.json()
    except ObservabilityUnavailable:
        raise
    except (requests.exceptions.RequestException, ValueError) as exc:
        status_code = getattr(getattr(exc, "response", None), "status_code", None)
        reason = "permission_denied" if status_code == 403 else "logging_source_unavailable"
        raise ObservabilityUnavailable(reason) from None
    entries = payload.get("entries", [])
    if not isinstance(entries, list):
        entries = []
    next_token = payload.get("nextPageToken")
    return [entry for entry in entries if isinstance(entry, dict)], (
        next_token if isinstance(next_token, str) else None
    )


def _event_filter(base: str, event_filters: list[str]) -> str:
    return f"{base} AND ({' OR '.join(event_filters)})"


def _metadata(entry: dict[str, Any]) -> dict[str, Any]:
    payload = entry.get("jsonPayload")
    return payload if isinstance(payload, dict) else {}


def _timestamp(entry: dict[str, Any]) -> datetime | None:
    value = entry.get("timestamp")
    if not isinstance(value, str):
        return None
    try:
        return datetime.fromisoformat(value).astimezone(UTC)
    except ValueError:
        return None


def _float_field(payload: dict[str, Any], key: str) -> float | None:
    value = payload.get(key)
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    number = float(value)
    return max(0.0, number) if math.isfinite(number) else None


def _request_record(entry: dict[str, Any]) -> RequestRecord | None:
    payload = _metadata(entry)
    timestamp = _timestamp(entry)
    request_id = payload.get("request_id")
    method = payload.get("method")
    endpoint = payload.get("route")
    status_code = payload.get("status_code")
    duration = _float_field(payload, "duration_ms")
    if not timestamp or not isinstance(request_id, str) or not isinstance(method, str):
        return None
    if (
        not isinstance(endpoint, str)
        or isinstance(status_code, bool)
        or not isinstance(status_code, int)
        or not 100 <= status_code <= 599
        or duration is None
    ):
        return None
    try:
        parsed_id = UUID(request_id)
    except ValueError:
        return None
    error_category = payload.get("exception_category")
    return RequestRecord(
        request_id=parsed_id,
        timestamp=timestamp,
        method=method[:12],
        endpoint=endpoint[:200],
        status_code=status_code,
        duration_ms=duration,
        error_category=error_category[:64] if isinstance(error_category, str) else None,
        slow=duration >= SLOW_REQUEST_MS,
    )


def _percentile(values: list[float], percentile: float) -> float | None:
    if not values:
        return None
    ordered = sorted(values)
    position = (len(ordered) - 1) * percentile
    lower = int(position)
    upper = min(lower + 1, len(ordered) - 1)
    weight = position - lower
    return round(ordered[lower] * (1 - weight) + ordered[upper] * weight, 3)


def _latency(records: list[RequestRecord]) -> LatencySummary:
    values = [record.duration_ms for record in records]
    return LatencySummary(
        average_ms=round(sum(values) / len(values), 3) if values else None,
        p50_ms=_percentile(values, 0.50),
        p95_ms=_percentile(values, 0.95),
        p99_ms=_percentile(values, 0.99),
    )


def _aggregate_entries(
    event_name: str,
    minutes: int,
    runtime: tuple[str, str, Any],
) -> tuple[list[dict[str, Any]], bool, datetime, datetime]:
    project, service, session = runtime
    start, end = _time_window(minutes)
    filter_expression = _event_filter(
        _base_filter(project, service, start, end),
        _EVENT_FILTERS[event_name],
    )
    entries: list[dict[str, Any]] = []
    token: str | None = None
    while len(entries) < MAX_AGGREGATE_REQUESTS:
        page_size = min(1000, MAX_AGGREGATE_REQUESTS - len(entries))
        page, token = _fetch_page(
            session,
            project,
            filter_expression,
            page_size=page_size,
            page_token=token,
        )
        entries.extend(page)
        if not token or not page:
            break
    return entries, token is not None, start, end


_aggregate_lock = threading.Lock()
_aggregate_cache: dict[tuple[str, int, int], tuple[float, tuple[list[dict[str, Any]], bool, datetime, datetime]]] = {}


def _cached_aggregate(event_name: str, minutes: int) -> tuple[list[dict[str, Any]], bool, datetime, datetime]:
    runtime = _get_runtime()
    project, service, _ = runtime
    key = (f"{project}/{service}/{event_name}", minutes, int(time.monotonic() // AGGREGATE_CACHE_SECONDS))
    now = time.monotonic()
    try:
        with _aggregate_lock:
            for stale_key, (created, _) in list(_aggregate_cache.items()):
                if now - created > AGGREGATE_CACHE_SECONDS:
                    _aggregate_cache.pop(stale_key, None)
            cached = _aggregate_cache.get(key)
            if cached is not None:
                return cached[1]
            value = _aggregate_entries(event_name, minutes, runtime)
            _aggregate_cache[key] = (now, value)
            return value
    finally:
        _close_session(runtime[2])


def _meta(available: bool, partial: bool, reason: str | None, start: datetime, end: datetime) -> dict[str, Any]:
    return {
        "source": "cloud_logging",
        "available": available,
        "partial": partial,
        "unavailable_reason": reason,
        "window_start": start,
        "window_end": end,
    }


def _empty_meta(minutes: int, reason: str) -> dict[str, Any]:
    start, end = _time_window(minutes)
    return _meta(False, False, reason, start, end)


def _query_filter(
    base: str,
    *,
    method: str | None = None,
    endpoint: str | None = None,
    status_code: int | None = None,
    request_id: UUID | None = None,
) -> str:
    filters = [base, _EVENT_FILTERS["requests"][0]]
    if method:
        filters.append(f'jsonPayload.method="{method}"')
    if endpoint:
        filters.append(f'jsonPayload.route="{endpoint}"')
    if status_code is not None:
        filters.append(f"jsonPayload.status_code={status_code}")
    if request_id:
        filters.append(f'jsonPayload.request_id="{request_id}"')
    return " AND ".join(filters)


def _filters_fingerprint(minutes: int, filters: RequestFilters) -> str:
    value = f"{minutes}:{filters.model_dump_json()}"
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _decode_page_cursor(
    cursor: str,
    *,
    minutes: int,
    filters: RequestFilters,
) -> tuple[datetime, datetime, str]:
    try:
        encoded, signature = cursor.rsplit(".", 1)
        secret = os.getenv("OBSERVABILITY_CURSOR_SECRET") or os.getenv("JWT_SECRET_KEY")
        if not secret:
            raise ValueError
        expected = hmac.new(secret.encode("utf-8"), encoded.encode("ascii"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(signature, expected):
            raise ValueError
        raw = base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4))
        payload = json.loads(raw)
        start = datetime.fromisoformat(payload["start"]).astimezone(UTC)
        end = datetime.fromisoformat(payload["end"]).astimezone(UTC)
        token = payload["token"]
        if (
            payload.get("fingerprint") != _filters_fingerprint(minutes, filters)
            or not isinstance(token, str)
            or not token
            or end > _utc_now() + timedelta(minutes=1)
            or start < end - timedelta(days=1)
        ):
            raise ValueError
    except (ValueError, KeyError, TypeError, json.JSONDecodeError):
        raise ValueError("Invalid page token or filters changed") from None
    return start, end, token


def _encode_page_cursor(
    token: str,
    *,
    start: datetime,
    end: datetime,
    minutes: int,
    filters: RequestFilters,
) -> str:
    payload = json.dumps(
        {
            "start": start.isoformat(),
            "end": end.isoformat(),
            "token": token,
            "fingerprint": _filters_fingerprint(minutes, filters),
        },
        separators=(",", ":"),
    ).encode("utf-8")
    encoded = base64.urlsafe_b64encode(payload).decode("ascii").rstrip("=")
    secret = os.getenv("OBSERVABILITY_CURSOR_SECRET") or os.getenv("JWT_SECRET_KEY")
    if not secret:
        raise ObservabilityUnavailable("credentials_unavailable")
    signature = hmac.new(secret.encode("utf-8"), encoded.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{encoded}.{signature}"


def list_requests(
    *,
    minutes: int,
    page_size: int,
    page_token: str | None,
    filters: RequestFilters,
) -> dict[str, Any]:
    start, end = _time_window(minutes)
    session = None
    try:
        project, service, session = _get_runtime()
        cloud_page_token = None
        if page_token:
            start, end, cloud_page_token = _decode_page_cursor(
                page_token,
                minutes=minutes,
                filters=filters,
            )
        base = _base_filter(project, service, start, end)
        expression = _query_filter(
            base,
            method=filters.method,
            endpoint=filters.endpoint,
            status_code=filters.status_code,
            request_id=filters.request_id,
        )
        entries, next_token = _fetch_page(
            session,
            project,
            expression,
            page_size=page_size,
            page_token=cloud_page_token,
        )
        items = [record for entry in entries if (record := _request_record(entry))]
        return {
            **_meta(True, False, None, start, end),
            "items": items,
            "page_size": page_size,
            "next_page_token": (
                _encode_page_cursor(
                    next_token,
                    start=start,
                    end=end,
                    minutes=minutes,
                    filters=filters,
                )
                if next_token
                else None
            ),
            "filters": filters,
        }
    except ObservabilityUnavailable as exc:
        return {
            **_meta(False, False, exc.reason, start, end),
            "items": [],
            "page_size": page_size,
            "next_page_token": None,
            "filters": filters,
        }
    finally:
        if session is not None:
            _close_session(session)


def request_detail(request_id: UUID, hours: int) -> dict[str, Any]:
    end = _utc_now()
    start = end - timedelta(hours=hours)
    session = None
    try:
        project, service, session = _get_runtime()
        base = _base_filter(project, service, start, end)
        expression = f'{base} AND jsonPayload.request_id="{request_id}"'
        entries: list[dict[str, Any]] = []
        token: str | None = None
        while len(entries) < 200:
            page, token = _fetch_page(
                session,
                project,
                expression,
                page_size=min(100, 200 - len(entries)),
                page_token=token,
            )
            entries.extend(page)
            if not token or not page:
                break
        request = next(
            (
                record
                for entry in entries
                if _metadata(entry).get("event") == "http_request"
                and (record := _request_record(entry)) is not None
            ),
            None,
        )
        spans = [
            TimingSpan(timestamp=timestamp, stage=payload["stage"][:100], duration_ms=duration)
            for entry in entries
            if (payload := _metadata(entry)).get("event") == "auth_stage_timing"
            and isinstance(payload.get("stage"), str)
            and (timestamp := _timestamp(entry))
            and (duration := _float_field(payload, "duration_ms")) is not None
        ]
        database_events = [event for entry in entries if (event := _database_event(entry))]
        return {
            **_meta(True, token is not None, None, start, end),
            "request": request,
            "spans": spans,
            "database_events": database_events,
        }
    except ObservabilityUnavailable as exc:
        return {
            **_meta(False, False, exc.reason, start, end),
            "request": None,
            "spans": [],
            "database_events": [],
        }
    finally:
        if session is not None:
            _close_session(session)


def _database_event(entry: dict[str, Any]) -> DatabaseEvent | None:
    payload = _metadata(entry)
    timestamp = _timestamp(entry)
    event_name = payload.get("event")
    if not timestamp or event_name not in {
        "database_slow_query",
        "database_error",
        "database_connection_invalidated",
    }:
        return None
    request_id = payload.get("request_id")
    try:
        parsed_id = UUID(request_id) if isinstance(request_id, str) else None
    except ValueError:
        parsed_id = None
    return DatabaseEvent(
        timestamp=timestamp,
        request_id=parsed_id,
        event=event_name,
        operation=payload.get("operation")[:64] if isinstance(payload.get("operation"), str) else None,
        query_name=(
            payload["query_name"]
            if isinstance(payload.get("query_name"), str)
            and payload["query_name"] in _SAFE_QUERY_NAMES
            else None
        ),
        duration_ms=_float_field(payload, "duration_ms"),
        error_category=(
            payload.get("error_category")[:64]
            if isinstance(payload.get("error_category"), str)
            else None
        ),
        sqlstate=(
            payload.get("sqlstate")
            if isinstance(payload.get("sqlstate"), str)
            and re.fullmatch(r"[A-Z0-9]{5}", payload["sqlstate"])
            else None
        ),
        pool_size=_nonnegative_int(payload.get("pool_size")),
        checked_out=_nonnegative_int(payload.get("checked_out")),
        overflow=_nonnegative_int(payload.get("overflow")),
    )


def _nonnegative_int(value: Any) -> int | None:
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        return None
    return value


def overview(minutes: int) -> dict[str, Any]:
    try:
        entries, partial, start, end = _cached_aggregate("requests", minutes)
    except ObservabilityUnavailable as exc:
        return {
            **_empty_meta(minutes, exc.reason),
            "request_count": None,
            "successful_count": None,
            "failed_count": None,
            "slow_request_count": None,
            "sampled_request_count": None,
            "latency": LatencySummary(),
            "traffic": [],
            "status_distribution": [],
            "recent_requests": [],
        }
    records = [record for entry in entries if (record := _request_record(entry))]
    statuses = Counter(record.status_code for record in records)
    bucket_seconds = max(60, (minutes * 60) // 10)
    buckets: dict[int, list[int]] = defaultdict(lambda: [0, 0])
    for record in records:
        key = int(record.timestamp.timestamp()) // bucket_seconds * bucket_seconds
        buckets[key][0] += 1
        if record.status_code >= 400:
            buckets[key][1] += 1
    return {
        **_meta(True, partial, None, start, end),
        "request_count": len(records),
        "successful_count": sum(count for status, count in statuses.items() if 200 <= status < 400),
        "failed_count": sum(count for status, count in statuses.items() if status >= 400),
        "slow_request_count": sum(record.slow for record in records),
        "sampled_request_count": len(records),
        "latency": _latency(records),
        "traffic": [
            TrafficBucket(timestamp=datetime.fromtimestamp(key, UTC), requests=counts[0], errors=counts[1])
            for key, counts in sorted(buckets.items())
        ],
        "status_distribution": [StatusCount(status_code=code, count=count) for code, count in sorted(statuses.items())],
        "recent_requests": records[:20],
    }


def performance(minutes: int) -> dict[str, Any]:
    overview_data = overview(minutes)
    if not overview_data["available"]:
        return {
            **{key: overview_data[key] for key in ("source", "available", "partial", "unavailable_reason", "window_start", "window_end")},
            "sampled_request_count": None,
            "latency": LatencySummary(),
            "slow_endpoints": [],
            "operation_timings": [],
        }
    request_entries, request_partial, start, end = _cached_aggregate("requests", minutes)
    grouped: dict[str, list[float]] = defaultdict(list)
    for entry in request_entries:
        record = _request_record(entry)
        if record:
            grouped[record.endpoint].append(record.duration_ms)
    slow_endpoints = [
        EndpointLatency(
            endpoint=endpoint,
            request_count=len(values),
            average_ms=round(sum(values) / len(values), 3),
            p95_ms=_percentile(values, 0.95) or 0.0,
            max_ms=max(values),
        )
        for endpoint, values in grouped.items()
        if max(values) >= SLOW_REQUEST_MS
    ]
    try:
        span_entries, span_partial, _, _ = _cached_aggregate("spans", minutes)
    except ObservabilityUnavailable:
        span_entries, span_partial = [], True
    span_values: dict[str, list[float]] = defaultdict(list)
    for entry in span_entries:
        payload = _metadata(entry)
        stage = payload.get("stage")
        duration = _float_field(payload, "duration_ms")
        if isinstance(stage, str) and duration is not None:
            span_values[stage[:100]].append(duration)
    operation_timings = [
        OperationTiming(
            stage=stage,
            count=len(values),
            average_ms=round(sum(values) / len(values), 3),
            p95_ms=_percentile(values, 0.95) or 0.0,
            max_ms=max(values),
        )
        for stage, values in sorted(span_values.items())
    ]
    return {
        **_meta(
            True,
            request_partial or span_partial,
            "timing_spans_unavailable" if span_partial else None,
            start,
            end,
        ),
        "sampled_request_count": overview_data["sampled_request_count"],
        "latency": overview_data["latency"],
        "slow_endpoints": sorted(slow_endpoints, key=lambda item: item.p95_ms, reverse=True)[:20],
        "operation_timings": operation_timings,
    }


def errors(minutes: int) -> dict[str, Any]:
    overview_data = overview(minutes)
    if not overview_data["available"]:
        return {
            **{key: overview_data[key] for key in ("source", "available", "partial", "unavailable_reason", "window_start", "window_end")},
            "error_count": None,
            "by_endpoint": [],
            "by_status": [],
            "items": [],
        }
    entries, partial, start, end = _cached_aggregate("requests", minutes)
    records = [record for entry in entries if (record := _request_record(entry)) and record.status_code >= 400]
    endpoint_counts = Counter(record.endpoint for record in records)
    status_counts = Counter(record.status_code for record in records)
    return {
        **_meta(True, partial, None, start, end),
        "error_count": len(records),
        "by_endpoint": [ErrorGroup(endpoint=endpoint, count=count) for endpoint, count in endpoint_counts.most_common(20)],
        "by_status": [ErrorGroup(status_code=code, count=count) for code, count in sorted(status_counts.items())],
        "items": [
            ErrorRecord(
                timestamp=record.timestamp,
                request_id=record.request_id,
                method=record.method,
                endpoint=record.endpoint,
                status_code=record.status_code,
                error_category=record.error_category or ("client_error" if record.status_code < 500 else "server_error"),
            )
            for record in records[:100]
        ],
    }


def database(minutes: int) -> dict[str, Any]:
    try:
        entries, partial, start, end = _cached_aggregate("database", minutes)
    except ObservabilityUnavailable as exc:
        return {
            **_empty_meta(minutes, exc.reason),
            "slow_query_count": None,
            "error_count": None,
            "events": [],
            "operation_timings": [],
        }
    events = [event for entry in entries if (event := _database_event(entry))]
    operation_groups: dict[str, list[float]] = defaultdict(list)
    for event in events:
        if event.operation and event.duration_ms is not None:
            operation_groups[event.operation].append(event.duration_ms)
    try:
        span_entries, span_partial, _, _ = _cached_aggregate("spans", minutes)
    except ObservabilityUnavailable:
        span_entries, span_partial = [], True
    database_stage_prefixes = (
        "rate_limit.",
        "login.rate_limit",
        "login.user_lookup",
        "auth_dependency.user_college_query",
        "auth_dependency.connection_checkout",
        "auth_dependency.sql_execute",
        "auth_dependency.result_fetch_orm",
    )
    for entry in span_entries:
        payload = _metadata(entry)
        stage = payload.get("stage")
        duration = _float_field(payload, "duration_ms")
        if (
            isinstance(stage, str)
            and stage.startswith(database_stage_prefixes)
            and duration is not None
        ):
            operation_groups[stage[:100]].append(duration)
    operations = [
        OperationTiming(
            stage=name,
            count=len(values),
            average_ms=round(sum(values) / len(values), 3),
            p95_ms=_percentile(values, 0.95) or 0.0,
            max_ms=max(values),
        )
        for name, values in sorted(operation_groups.items())
    ]
    return {
        **_meta(
            True,
            partial or span_partial,
            "timing_spans_unavailable" if span_partial else None,
            start,
            end,
        ),
        "slow_query_count": sum(event.event == "database_slow_query" for event in events),
        "error_count": sum(event.event == "database_error" for event in events),
        "events": events[:100],
        "operation_timings": operations,
    }


def validate_request_filters(
    method: str | None,
    endpoint: str | None,
    status_code: int | None,
    request_id: UUID | None,
) -> RequestFilters:
    if method is not None and method.upper() not in _ALLOWED_METHODS:
        raise ValueError("Unsupported HTTP method filter")
    if endpoint is not None and not _FILTER_TOKEN.fullmatch(endpoint):
        raise ValueError("Invalid endpoint filter")
    return RequestFilters(
        method=method.upper() if method else None,
        endpoint=endpoint,
        status_code=status_code,
        request_id=request_id,
    )