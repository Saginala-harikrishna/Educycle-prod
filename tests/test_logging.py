from __future__ import annotations

import asyncio
import io
import json
import logging
import time
from types import SimpleNamespace
from uuid import UUID

import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.pool import QueuePool
from sqlalchemy.exc import OperationalError
from sqlalchemy.exc import TimeoutError as SQLAlchemyTimeoutError
from starlette.datastructures import UploadFile

from core.logging_config import (
    StructuredJsonFormatter,
    configure_logging,
    current_request_id,
    error_category,
    request_id_context,
)
from core.request_logging import RequestLoggingMiddleware
from db.observability import (
    _database_error_fields,
    _safe_sqlstate,
    database_error_category,
    instrument_engine,
)


def _capture_json(logger_name: str):
    stream = io.StringIO()
    handler = logging.StreamHandler(stream)
    handler.setFormatter(StructuredJsonFormatter("test-service", "test", "test-version"))
    logger = logging.getLogger(logger_name)
    old_level = logger.level
    old_propagate = logger.propagate
    logger.setLevel(logging.INFO)
    logger.propagate = False
    logger.addHandler(handler)
    return stream, logger, handler, old_level, old_propagate


def _captured_events(stream: io.StringIO) -> list[dict[str, object]]:
    return [json.loads(line) for line in stream.getvalue().splitlines()]


def _restore_capture(logger, handler, old_level, old_propagate) -> None:
    logger.removeHandler(handler)
    handler.close()
    logger.setLevel(old_level)
    logger.propagate = old_propagate


def test_json_formatter_emits_metadata_and_safe_fields() -> None:
    formatter = StructuredJsonFormatter("educycle-api", "staging", "test-build")
    token = request_id_context.set("123e4567-e89b-42d3-a456-426614174000")
    try:
        record = logging.LogRecord("educycle.test", logging.WARNING, "", 1, "slow query", (), None)
        record.event = "database_slow_query"
        record.duration_ms = 25.5
        record.sql = "SELECT 'private-value'"
        payload = json.loads(formatter.format(record))
    finally:
        request_id_context.reset(token)

    assert payload["severity"] == "WARNING"
    assert payload["service"] == "educycle-api"
    assert payload["environment"] == "staging"
    assert payload["version"] == "test-build"
    assert payload["request_id"] == "123e4567-e89b-42d3-a456-426614174000"
    assert payload["event"] == "database_slow_query"
    assert "sql" not in payload
    assert "private-value" not in json.dumps(payload)


def test_logging_configuration_is_local_and_does_not_duplicate_handlers(monkeypatch) -> None:
    root_logger = logging.getLogger()
    old_handlers = root_logger.handlers[:]
    old_level = root_logger.level
    old_access_disabled = logging.getLogger("uvicorn.access").disabled
    uvicorn_logger = logging.getLogger("uvicorn.error")
    old_uvicorn_handlers = uvicorn_logger.handlers[:]
    old_uvicorn_level = uvicorn_logger.level
    old_uvicorn_propagate = uvicorn_logger.propagate
    provider_loggers = {
        name: logging.getLogger(name)
        for name in ("aiosmtplib", "cloudinary", "sqlalchemy.engine", "sqlalchemy.pool")
    }
    old_provider_disabled = {name: logger.disabled for name, logger in provider_loggers.items()}
    first_stream = io.StringIO()
    second_stream = io.StringIO()
    monkeypatch.setenv("LOG_LEVEL", "DEBUG")
    monkeypatch.setenv("SERVICE_NAME", "educycle-test")
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)
    try:
        configure_logging(first_stream)
        configure_logging(second_stream)
        managed_handlers = [
            handler for handler in root_logger.handlers if getattr(handler, "_educycle_json_handler", False)
        ]
        assert len(managed_handlers) == 1
        assert root_logger.level == logging.DEBUG
        assert logging.getLogger("uvicorn.access").disabled
        logging.getLogger("educycle.config-test").debug("local-json-log")
        payload = json.loads(second_stream.getvalue().strip())
        assert payload["message"] == "local-json-log"
        assert payload["environment"] == "test"
        assert first_stream.getvalue() == ""
    finally:
        for handler in tuple(root_logger.handlers):
            if getattr(handler, "_educycle_json_handler", False):
                root_logger.removeHandler(handler)
                handler.close()
        root_logger.handlers[:] = old_handlers
        root_logger.setLevel(old_level)
        logging.getLogger("uvicorn.access").disabled = old_access_disabled
        uvicorn_logger.handlers[:] = old_uvicorn_handlers
        uvicorn_logger.setLevel(old_uvicorn_level)
        uvicorn_logger.propagate = old_uvicorn_propagate
        for name, logger in provider_loggers.items():
            logger.disabled = old_provider_disabled[name]


def test_request_middleware_logs_route_status_timing_and_redacts_inputs() -> None:
    app = FastAPI()
    app.add_middleware(RequestLoggingMiddleware)

    @app.get("/api/listings/{listing_id}")
    def listing(listing_id: str):
        time.sleep(0.005)
        return {"listing_id": listing_id}

    @app.get("/api/quantity")
    def quantity(value: int):
        return {"value": value}

    @app.get("/api/denied")
    def denied():
        raise HTTPException(status_code=401, detail="private-response-detail")

    @app.get("/api/failure/{record_id}")
    def failure(record_id: str):
        raise RuntimeError("sensitive-password-and-email@example.test")

    @app.get("/api/pool-timeout")
    def pool_timeout():
        raise SQLAlchemyTimeoutError("private-pool-error")

    stream, logger, handler, old_level, old_propagate = _capture_json("core.request_logging")
    database_stream, database_logger, database_handler, database_level, database_propagate = _capture_json(
        "db.observability"
    )
    try:
        with TestClient(app) as client:
            valid_id = "123e4567-e89b-42d3-a456-426614174000"
            response = client.get(
                "/api/listings/private-listing-id?search=private-search-term",
                headers={"X-Request-ID": valid_id},
            )
            assert response.headers["X-Request-ID"] == valid_id

            rejected = client.get("/api/quantity?value=private-value")
            assert rejected.status_code == 422
            assert UUID(rejected.headers["X-Request-ID"]).version == 4

            denied = client.get("/api/denied")
            assert denied.status_code == 401

            failed = client.get("/api/failure/private-record-id")
            assert failed.status_code == 500
            assert failed.text == "Internal Server Error"
            pool_failed = client.get(
                "/api/pool-timeout",
                headers={"X-Request-ID": "123e4567-e89b-42d3-a456-426614174000"},
            )
            assert pool_failed.status_code == 500
    finally:
        _restore_capture(logger, handler, old_level, old_propagate)
        _restore_capture(database_logger, database_handler, database_level, database_propagate)

    events = _captured_events(stream)
    listing_event = next(event for event in events if event.get("route") == "/api/listings/{listing_id}")
    validation_event = next(event for event in events if event.get("status_code") == 422)
    http_event = next(event for event in events if event.get("status_code") == 401)
    failure_event = next(event for event in events if event.get("status_code") == 500)
    assert listing_event["request_id"] == "123e4567-e89b-42d3-a456-426614174000"
    assert listing_event["status_class"] == "2xx"
    assert isinstance(listing_event["duration_ms"], float)
    assert listing_event["duration_ms"] >= 0
    assert validation_event["exception_category"] == "validation_error"
    assert http_event["exception_category"] == "http_error"
    assert failure_event["exception_category"] == "unexpected"
    pool_failure_event = next(
        event for event in events if event.get("exception_category") == "database_pool_timeout"
    )
    assert pool_failure_event["request_id"] == "123e4567-e89b-42d3-a456-426614174000"
    database_events = _captured_events(database_stream)
    pool_event = next(event for event in database_events if event.get("error_category") == "pool_checkout_timeout")
    assert pool_event["request_id"] == pool_failure_event["request_id"]
    serialized = json.dumps(events)
    for sensitive_value in (
        "private-listing-id",
        "private-search-term",
        "private-value",
        "private-response-detail",
        "private-record-id",
        "sensitive-password",
        "email@example.test",
        "private-pool-error",
    ):
        assert sensitive_value not in serialized


def test_request_id_validation_rejects_non_uuid_values() -> None:
    from core.request_logging import validated_request_id

    accepted = "123e4567-e89b-42d3-a456-426614174000"
    assert validated_request_id(accepted) == accepted
    assert UUID(validated_request_id("client-value-with-pii@example.test")).version == 4
    assert UUID(validated_request_id(None)).version == 4


def test_request_context_is_reset_after_asgi_response() -> None:
    request_id = "123e4567-e89b-42d3-a456-426614174000"
    responses: list[dict[str, object]] = []

    async def app(scope, receive, send):
        await send({"type": "http.response.start", "status": 204, "headers": []})
        await send({"type": "http.response.body", "body": b""})

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message):
        responses.append(message)

    stream, logger, handler, old_level, old_propagate = _capture_json("core.request_logging")
    try:
        async def invoke():
            scope = {
                "type": "http",
                "method": "GET",
                "path": "/health",
                "headers": [(b"x-request-id", request_id.encode("ascii"))],
                "state": {},
            }
            await RequestLoggingMiddleware(app)(scope, receive, send)
            assert current_request_id() is None

        asyncio.run(invoke())
    finally:
        _restore_capture(logger, handler, old_level, old_propagate)

    assert any(
        name.lower() == b"x-request-id" and value == request_id.encode("ascii")
        for name, value in responses[0]["headers"]
    )
    assert _captured_events(stream)[0]["request_id"] == request_id


def test_sqlalchemy_slow_query_and_pool_timeout_are_classified(monkeypatch) -> None:
    engine = create_engine("sqlite:///:memory:")
    stream, logger, handler, old_level, old_propagate = _capture_json("db.observability")
    monkeypatch.setenv("DB_SLOW_QUERY_MS", "0")
    try:
        instrument_engine(engine)
        instrument_engine(engine)
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    finally:
        engine.dispose()
        _restore_capture(logger, handler, old_level, old_propagate)

    events = _captured_events(stream)
    slow_events = [event for event in events if event.get("event") == "database_slow_query"]
    assert len(slow_events) == 1
    assert slow_events[0]["operation"] == "sql_execution"
    assert "SELECT" not in json.dumps(slow_events[0])
    assert database_error_category(SQLAlchemyTimeoutError("do-not-log-this")) == "pool_checkout_timeout"
    assert error_category(SQLAlchemyTimeoutError("do-not-log-this")) == "database_pool_timeout"


def test_sqlalchemy_error_logs_safe_exception_diagnostics() -> None:
    engine = create_engine("sqlite:///:memory:", poolclass=QueuePool)
    stream, logger, handler, old_level, old_propagate = _capture_json("db.observability")
    token = request_id_context.set("123e4567-e89b-42d3-a456-426614174000")
    try:
        instrument_engine(engine)
        with engine.connect() as connection:
            with pytest.raises(Exception):
                connection.execute(text("SELECT * FROM private_table"))
    finally:
        request_id_context.reset(token)
        engine.dispose()
        _restore_capture(logger, handler, old_level, old_propagate)

    event = next(event for event in _captured_events(stream) if event.get("event") == "database_error")
    assert event["request_id"] == "123e4567-e89b-42d3-a456-426614174000"
    assert event["operation"] == "sql_execution"
    assert event["driver_exception_class"] == "OperationalError"
    assert event["sqlalchemy_exception_class"] == "OperationalError"
    assert event["error_category"] == "query_failure"
    assert event["sqlstate"] == "unavailable"
    assert event["operation"] == "sql_execution"
    assert event["connection_invalidated"] is False
    serialized = json.dumps(event)
    assert "private_table" not in serialized
    assert "SELECT" not in serialized


def test_safe_sqlstate_accepts_only_five_character_codes() -> None:
    assert _safe_sqlstate(type("DriverError", (), {"sqlstate": "08006"})()) == "08006"
    assert _safe_sqlstate(type("DriverError", (), {"sqlstate": "sensitive-value"})()) is None


def test_database_error_fields_extract_driver_context_without_sensitive_text() -> None:
    class DriverError(Exception):
        pgcode = "08006"

    driver_exception = DriverError("private-driver-message")
    sqlalchemy_exception = OperationalError(
        "private-sql-statement",
        {},
        driver_exception,
        connection_invalidated=True,
    )
    exception_context = SimpleNamespace(
        original_exception=driver_exception,
        sqlalchemy_exception=sqlalchemy_exception,
        is_disconnect=True,
        is_pre_ping=False,
        connection=None,
    )

    fields = _database_error_fields(exception_context)

    assert fields == {
        "operation": "connection_establishment",
        "error_category": "connection_failure",
        "driver_exception_class": "DriverError",
        "sqlalchemy_exception_class": "OperationalError",
        "sqlstate": "08006",
        "connection_invalidated": True,
    }
    assert "private-driver-message" not in json.dumps(fields)
    assert "private-sql-statement" not in json.dumps(fields)


def test_database_error_fields_classify_pool_pre_ping_as_checkout() -> None:
    driver_exception = RuntimeError("private-driver-message")
    sqlalchemy_exception = OperationalError("private-sql", {}, driver_exception)
    fields = _database_error_fields(
        SimpleNamespace(
            original_exception=driver_exception,
            sqlalchemy_exception=sqlalchemy_exception,
            is_disconnect=True,
            is_pre_ping=True,
            connection=None,
        )
    )

    assert fields["operation"] == "connection_checkout"


def test_cloudinary_success_and_failure_logs_are_sanitized(monkeypatch) -> None:
    from services import cloudinary_service, listing_services

    async def direct_threadpool(function, *args, **kwargs):
        return function(*args, **kwargs)

    monkeypatch.setattr(cloudinary_service, "run_in_threadpool", direct_threadpool)
    monkeypatch.setattr(cloudinary_service, "_prepare_image_contents", lambda _: io.BytesIO(b"processed"))
    monkeypatch.setattr(
        listing_services,
        "run_in_threadpool",
        direct_threadpool,
    )
    upload_file = UploadFile(filename="image.png", file=io.BytesIO(b"source"), size=6)
    storage_url = "https://res.cloudinary.com/private-cloud/private-image"
    storage_key = "private-storage-key"
    stream, logger, handler, old_level, old_propagate = _capture_json("services.cloudinary_service")
    token = request_id_context.set("123e4567-e89b-42d3-a456-426614174000")
    try:
        monkeypatch.setattr(
            cloudinary_service.cloudinary.uploader,
            "upload",
            lambda *args, **kwargs: {
                "secure_url": storage_url,
                "public_id": storage_key,
                "format": "png",
                "bytes": 9,
            },
        )
        result = __import__("asyncio").run(cloudinary_service.upload_listing_image(upload_file))
        assert result["storage_key"] == storage_key

        monkeypatch.setattr(
            cloudinary_service.cloudinary.uploader,
            "upload",
            lambda *args, **kwargs: (_ for _ in ()).throw(RuntimeError("private-provider-response")),
        )
        failing_file = UploadFile(filename="image.png", file=io.BytesIO(b"source"), size=6)
        with pytest.raises(HTTPException):
            __import__("asyncio").run(cloudinary_service.upload_listing_image(failing_file))
    finally:
        request_id_context.reset(token)
        _restore_capture(logger, handler, old_level, old_propagate)

    events = _captured_events(stream)
    assert any(event.get("outcome") == "success" for event in events)
    failure_event = next(event for event in events if event.get("outcome") == "failure")
    assert failure_event["error_category"] == "unexpected"
    assert all(event["request_id"] == "123e4567-e89b-42d3-a456-426614174000" for event in events)
    serialized = json.dumps(events)
    assert storage_url not in serialized
    assert storage_key not in serialized
    assert "private-provider-response" not in serialized


def test_cloudinary_destroy_logs_success_and_failure_without_storage_key(monkeypatch) -> None:
    from services import listing_services

    async def direct_threadpool(function, *args, **kwargs):
        return function(*args, **kwargs)

    monkeypatch.setattr(listing_services, "run_in_threadpool", direct_threadpool)
    monkeypatch.setattr(listing_services.cloudinary.uploader, "destroy", lambda *args, **kwargs: {})
    storage_key = "private-cleanup-storage-key"
    stream, logger, handler, old_level, old_propagate = _capture_json("services.listing_services")
    token = request_id_context.set("123e4567-e89b-42d3-a456-426614174000")
    try:
        asyncio.run(listing_services._destroy_cloudinary_image(storage_key))

        def fail_destroy(*args, **kwargs):
            raise RuntimeError("private-cleanup-provider-detail")

        monkeypatch.setattr(listing_services.cloudinary.uploader, "destroy", fail_destroy)
        assert not asyncio.run(listing_services._destroy_cloudinary_image(storage_key))
    finally:
        request_id_context.reset(token)
        _restore_capture(logger, handler, old_level, old_propagate)

    events = _captured_events(stream)
    assert [event["outcome"] for event in events] == ["success", "failure"]
    assert all(event["request_id"] == "123e4567-e89b-42d3-a456-426614174000" for event in events)
    assert storage_key not in json.dumps(events)
    assert "private-cleanup-provider-detail" not in json.dumps(events)


def test_smtp_success_and_failure_logs_are_sanitized(monkeypatch) -> None:
    from core import email

    monkeypatch.setenv("EMAIL_FROM", "sender@example.test")
    monkeypatch.setenv("SMTP_HOST", "localhost")
    monkeypatch.setenv("SMTP_PORT", "587")
    monkeypatch.setenv("SMTP_USERNAME", "test-user")
    monkeypatch.setenv("SMTP_PASSWORD", "test-smtp-secret")
    calls: list[dict[str, object]] = []

    async def fake_send(message, **kwargs):
        calls.append(kwargs)

    monkeypatch.setattr(email.aiosmtplib, "send", fake_send)
    stream, logger, handler, old_level, old_propagate = _capture_json("core.email")
    token = request_id_context.set("123e4567-e89b-42d3-a456-426614174000")
    try:
        asyncio.run(
            email.send_email(
                "private-recipient@example.test",
                "private-subject-otp-123456",
                "private-email-body-token",
                operation="registration_otp",
            )
        )

        async def fail_send(message, **kwargs):
            raise RuntimeError("private-smtp-response private-recipient@example.test")

        monkeypatch.setattr(email.aiosmtplib, "send", fail_send)
        with pytest.raises(RuntimeError):
            asyncio.run(
                email.send_email(
                    "private-recipient@example.test",
                    "private-subject-otp-123456",
                    "private-email-body-token",
                    operation="password_reset_otp",
                )
            )
    finally:
        request_id_context.reset(token)
        _restore_capture(logger, handler, old_level, old_propagate)

    assert calls[0]["timeout"] == 20
    events = _captured_events(stream)
    assert [event["operation"] for event in events] == ["registration_otp", "password_reset_otp"]
    assert [event["outcome"] for event in events] == ["success", "failure"]
    assert all(event["request_id"] == "123e4567-e89b-42d3-a456-426614174000" for event in events)
    serialized = json.dumps(events)
    for sensitive_value in (
        "private-recipient@example.test",
        "private-subject-otp-123456",
        "private-email-body-token",
        "test-smtp-secret",
        "private-smtp-response",
    ):
        assert sensitive_value not in serialized