import json
import logging
import os
import sys
import time
from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import UTC, datetime
from typing import TextIO

from sqlalchemy.exc import (
    DBAPIError,
    InterfaceError,
    OperationalError,
)
from sqlalchemy.exc import (
    TimeoutError as SQLAlchemyTimeoutError,
)

request_id_context: ContextVar[str | None] = ContextVar("educycle_request_id", default=None)

SAFE_EXTRA_FIELDS = {
    "event",
    "request_id",
    "method",
    "route",
    "status_code",
    "status_class",
    "stage",
    "query_name",
    "duration_ms",
    "exception_category",
    "operation",
    "outcome",
    "error_category",
    "driver_exception_class",
    "sqlalchemy_exception_class",
    "sqlstate",
    "connection_invalidated",
    "pool_size",
    "checked_out",
    "overflow",
}

logger = logging.getLogger(__name__)


@contextmanager
def timed_stage(stage: str) -> Iterator[None]:
    started = time.perf_counter()
    try:
        yield
    finally:
        logger.info(
            "auth_stage_timing",
            extra={
                "event": "auth_stage_timing",
                "stage": stage,
                "duration_ms": round((time.perf_counter() - started) * 1000, 3),
            },
        )


def current_request_id() -> str | None:
    return request_id_context.get()


def error_category(exception: BaseException) -> str:
    if isinstance(exception, SQLAlchemyTimeoutError):
        return "database_pool_timeout"
    if isinstance(exception, DBAPIError):
        sqlstate = getattr(exception.orig, "pgcode", None) or getattr(
            exception.orig, "sqlstate", None
        )
        if (
            exception.connection_invalidated
            or isinstance(exception, InterfaceError)
            or (isinstance(exception, OperationalError) and str(sqlstate).startswith("08"))
        ):
            return "database_connection_failure"
        return "database_operation_failure"
    if isinstance(exception, TimeoutError) or "timeout" in type(exception).__name__.lower():
        return "timeout"
    if isinstance(exception, ConnectionError) or "connect" in type(exception).__name__.lower():
        return "connection_failure"
    if isinstance(exception, OSError):
        return "io_failure"
    return "unexpected"


class StructuredJsonFormatter(logging.Formatter):
    def __init__(self, service: str, environment: str, version: str) -> None:
        super().__init__()
        self.service = service
        self.environment = environment
        self.version = version

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, object] = {
            "timestamp": datetime.now(UTC).isoformat(),
            "severity": record.levelname,
            "message": record.getMessage(),
            "logger": record.name,
            "service": self.service,
            "environment": self.environment,
            "version": self.version,
            "request_id": current_request_id(),
        }
        for field in SAFE_EXTRA_FIELDS:
            value = getattr(record, field, None)
            if value is not None:
                payload[field] = value
        return json.dumps(payload, separators=(",", ":"), ensure_ascii=True)


def configure_logging(stream: TextIO | None = None) -> None:
    level_name = os.getenv("LOG_LEVEL", "INFO").upper()
    level = getattr(logging, level_name, logging.INFO)
    if not isinstance(level, int):
        level = logging.INFO

    handler = logging.StreamHandler(stream or sys.stdout)
    handler.setFormatter(
        StructuredJsonFormatter(
            service=os.getenv("SERVICE_NAME") or os.getenv("K_SERVICE", "educycle-api"),
            environment=os.getenv("APP_ENV")
            or ("production" if os.getenv("K_SERVICE") else "local"),
            version=os.getenv("APP_VERSION") or os.getenv("K_REVISION", "unknown"),
        )
    )
    handler._educycle_json_handler = True

    root_logger = logging.getLogger()
    for existing in tuple(root_logger.handlers):
        if getattr(existing, "_educycle_json_handler", False):
            root_logger.removeHandler(existing)
            existing.close()
    root_logger.addHandler(handler)
    root_logger.setLevel(level)
    logging.getLogger("uvicorn.access").disabled = True
    uvicorn_logger = logging.getLogger("uvicorn.error")
    uvicorn_logger.handlers.clear()
    uvicorn_logger.setLevel(level)
    uvicorn_logger.propagate = True
    for logger_name in ("aiosmtplib", "cloudinary", "sqlalchemy.engine", "sqlalchemy.pool"):
        logging.getLogger(logger_name).disabled = True