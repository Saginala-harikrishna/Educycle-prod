from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient

from core.dependencies import get_current_user
from main import app
from schemas.auth import UserProfile
from schemas.observability import RequestFilters
from services import observability


def _profile(role: str, account_status: str = "active") -> UserProfile:
    return UserProfile(
        id=uuid4(),
        full_name="Test Administrator",
        email="admin@example.com",
        role=role,
        status=account_status,
    )


@pytest.fixture
def client():
    original = app.dependency_overrides.copy()

    def no_database():
        yield None

    app.dependency_overrides.clear()
    app.dependency_overrides[get_current_user] = lambda: _profile("student")
    from db.dependencies import get_db

    app.dependency_overrides[get_db] = no_database
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    app.dependency_overrides.update(original)


def _admin(client: TestClient) -> None:
    app.dependency_overrides[get_current_user] = lambda: _profile("admin")


@pytest.mark.parametrize(
    "path",
    [
        "/admin/observability/overview",
        "/admin/observability/requests",
        "/admin/observability/requests/123e4567-e89b-42d3-a456-426614174000",
        "/admin/observability/performance",
        "/admin/observability/errors",
        "/admin/observability/database",
    ],
)
def test_student_is_denied_from_every_observability_endpoint(client, path):
    response = client.get(path)
    assert response.status_code == 403


def test_inactive_admin_and_missing_authentication_are_denied(client):
    app.dependency_overrides[get_current_user] = lambda: _profile("admin", "suspended")
    assert client.get("/admin/observability/overview").status_code == 403

    app.dependency_overrides.pop(get_current_user)
    assert client.get("/admin/observability/overview").status_code == 401


def test_overview_returns_explicit_unavailable_contract(client, monkeypatch):
    _admin(client)
    monkeypatch.setattr(
        observability,
        "overview",
        lambda minutes: {
            "source": "cloud_logging",
            "available": False,
            "partial": False,
            "unavailable_reason": "permission_denied",
            "window_start": datetime.now(UTC),
            "window_end": datetime.now(UTC),
            "request_count": None,
            "successful_count": None,
            "failed_count": None,
            "slow_request_count": None,
            "sampled_request_count": None,
            "latency": {},
            "traffic": [],
            "status_distribution": [],
            "recent_requests": [],
        },
    )

    response = client.get("/admin/observability/overview?minutes=60")
    assert response.status_code == 200
    payload = response.json()
    assert payload["source"] == "cloud_logging"
    assert payload["available"] is False
    assert payload["request_count"] is None
    assert payload["latency"]["p95_ms"] is None


def test_request_filters_and_pagination_are_validated_and_forwarded(client, monkeypatch):
    _admin(client)
    observed = {}

    def fake_list_requests(**kwargs):
        observed.update(kwargs)
        return {
            "source": "cloud_logging",
            "available": True,
            "partial": False,
            "unavailable_reason": None,
            "window_start": datetime.now(UTC),
            "window_end": datetime.now(UTC),
            "items": [],
            "page_size": kwargs["page_size"],
            "next_page_token": "next-cursor",
            "filters": kwargs["filters"],
        }

    monkeypatch.setattr(observability, "list_requests", fake_list_requests)
    response = client.get(
        "/admin/observability/requests?minutes=15&limit=25&method=post"
        "&endpoint=%2Fauth%2Flogin&status_code=500"
        "&request_id=123e4567-e89b-42d3-a456-426614174000"
    )
    assert response.status_code == 200
    assert observed["minutes"] == 15
    assert observed["page_size"] == 25
    assert observed["filters"] == RequestFilters(
        method="POST",
        endpoint="/auth/login",
        status_code=500,
        request_id="123e4567-e89b-42d3-a456-426614174000",
    )
    assert response.json()["next_page_token"] == "next-cursor"

    assert client.get("/admin/observability/requests?limit=101").status_code == 422
    assert client.get("/admin/observability/requests?method=TRACE").status_code == 422
    assert client.get("/admin/observability/requests?endpoint=%22%20OR%20true").status_code == 422


def test_cloud_logging_cursor_preserves_window_and_rejects_filter_changes(monkeypatch):
    request_id = str(uuid4())
    entries = [
        {
            "timestamp": "2026-11-03T10:00:00Z",
            "jsonPayload": {
                "event": "http_request",
                "request_id": request_id,
                "method": "GET",
                "route": "/auth/me",
                "status_code": 200,
                "duration_ms": 600.0,
                "email": "must-not-be-returned@example.com",
                "cookie": "must-not-be-returned",
            },
        }
    ]
    filters = RequestFilters(method="GET")
    observed_filters = []

    monkeypatch.setattr(observability, "_get_runtime", lambda: ("test-project", "test-service", object()))

    def fetch_page(_session, _project, filter_expression, *, page_size, page_token=None):
        observed_filters.append(filter_expression)
        if page_token is None:
            return entries, "cloud-page-token"
        return [], None

    monkeypatch.setattr(observability, "_fetch_page", fetch_page)
    first = observability.list_requests(
        minutes=60,
        page_size=1,
        page_token=None,
        filters=filters,
    )
    second = observability.list_requests(
        minutes=60,
        page_size=1,
        page_token=first["next_page_token"],
        filters=filters,
    )

    assert first["items"][0].request_id == UUID(request_id)
    assert first["items"][0].slow is False
    assert second["items"] == []
    assert observed_filters[0] == observed_filters[1]
    assert "must-not-be-returned" not in repr(first)
    with pytest.raises(ValueError, match="filters changed"):
        observability.list_requests(
            minutes=60,
            page_size=1,
            page_token=first["next_page_token"],
            filters=RequestFilters(method="POST"),
        )
    tampered_cursor = first["next_page_token"][:-1] + ("0" if first["next_page_token"][-1] != "0" else "1")
    with pytest.raises(ValueError, match="Invalid page token"):
        observability.list_requests(
            minutes=60,
            page_size=1,
            page_token=tampered_cursor,
            filters=filters,
        )


def test_request_detail_filters_every_log_to_one_request_id(monkeypatch):
    request_id = uuid4()
    captured = []
    monkeypatch.setattr(observability, "_get_runtime", lambda: ("test-project", "test-service", object()))

    def fetch_page(_session, _project, filter_expression, *, page_size, page_token=None):
        captured.append(filter_expression)
        return [], None

    monkeypatch.setattr(observability, "_fetch_page", fetch_page)
    result = observability.request_detail(request_id, 24)
    assert result["available"] is True
    assert f'jsonPayload.request_id="{request_id}"' in captured[0]
    assert " OR " not in captured[0]


def test_database_response_includes_database_related_timing_spans(monkeypatch):
    now = datetime.now(UTC)
    monkeypatch.setattr(
        observability,
        "_cached_aggregate",
        lambda event_name, _minutes: (
            ([], False, now, now)
            if event_name == "database"
            else (
                [
                    {"jsonPayload": {"event": "auth_stage_timing", "stage": "rate_limit.connection_checkout", "duration_ms": 700}},
                    {"jsonPayload": {"event": "auth_stage_timing", "stage": "auth_dependency.sql_execute", "duration_ms": 560}},
                    {"jsonPayload": {"event": "auth_stage_timing", "stage": "auth_dependency.jwt_verify", "duration_ms": 0.2}},
                ],
                False,
                now,
                now,
            )
        ),
    )

    result = observability.database(60)
    values = {item.stage: item.average_ms for item in result["operation_timings"]}
    assert values == {
        "auth_dependency.sql_execute": 560.0,
        "rate_limit.connection_checkout": 700.0,
    }
    assert result["available"] is True
    assert result["slow_query_count"] == 0
