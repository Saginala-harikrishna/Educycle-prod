import logging
import os
import re
import time
from typing import Any

from sqlalchemy import event
from sqlalchemy.engine import Engine
from sqlalchemy.exc import (
    DBAPIError,
    InterfaceError,
    OperationalError,
)
from sqlalchemy.exc import (
    TimeoutError as SQLAlchemyTimeoutError,
)

from core.logging_config import error_category

logger = logging.getLogger(__name__)


def _safe_query_name(statement: str) -> str:
    normalized = " ".join(statement.lower().split())
    if normalized.startswith("insert into rate_limit_buckets"):
        return "rate_limit_bucket_upsert"
    if normalized.startswith("delete from rate_limit_buckets"):
        return "rate_limit_bucket_cleanup"
    if " from users " in normalized and " join colleges " in normalized:
        return "auth_user_college_lookup"
    if " from users " in normalized and "email" in normalized:
        return "auth_user_email_lookup"
    return "other"


def _slow_query_threshold_ms() -> float:
    try:
        return max(0.0, float(os.getenv("DB_SLOW_QUERY_MS", "500")))
    except ValueError:
        return 500.0


def database_error_category(exception: BaseException) -> str:
    if isinstance(exception, SQLAlchemyTimeoutError):
        return "pool_checkout_timeout"
    if isinstance(exception, DBAPIError):
        sqlstate = getattr(exception.orig, "pgcode", None) or getattr(
            exception.orig, "sqlstate", None
        )
        if (
            exception.connection_invalidated
            or isinstance(exception, InterfaceError)
            or (isinstance(exception, OperationalError) and str(sqlstate).startswith("08"))
        ):
            return "connection_failure"
        return "query_failure"
    return error_category(exception)


def _safe_sqlstate(exception: BaseException | None) -> str | None:
    if exception is None:
        return None
    original = getattr(exception, "orig", exception)
    diagnostic = getattr(original, "diag", None)
    for sqlstate in (
        getattr(original, "sqlstate", None),
        getattr(original, "pgcode", None),
        getattr(diagnostic, "sqlstate", None),
    ):
        if isinstance(sqlstate, str) and re.fullmatch(r"[0-9A-Z]{5}", sqlstate):
            return sqlstate
    return None


def _database_error_fields(exception_context: Any) -> dict[str, str | bool]:
    original_exception = getattr(exception_context, "original_exception", None)
    sqlalchemy_exception = getattr(exception_context, "sqlalchemy_exception", None)
    driver_exception = getattr(sqlalchemy_exception, "orig", None)
    if not isinstance(driver_exception, BaseException):
        driver_exception = original_exception

    classified_exception = (
        sqlalchemy_exception
        if isinstance(sqlalchemy_exception, BaseException)
        else driver_exception
    )
    is_disconnect = bool(getattr(exception_context, "is_disconnect", False))
    invalidated = getattr(classified_exception, "connection_invalidated", None)
    if not isinstance(invalidated, bool):
        invalidated = is_disconnect

    if bool(getattr(exception_context, "is_pre_ping", False)):
        operation = "connection_checkout"
    elif getattr(exception_context, "connection", None) is None:
        operation = "connection_establishment"
    else:
        operation = "sql_execution"

    return {
        "operation": operation,
        "error_category": database_error_category(classified_exception),
        "driver_exception_class": type(driver_exception).__name__,
        "sqlalchemy_exception_class": (
            type(sqlalchemy_exception).__name__
            if isinstance(sqlalchemy_exception, BaseException)
            else "unavailable"
        ),
        "sqlstate": _safe_sqlstate(driver_exception) or "unavailable",
        "connection_invalidated": invalidated,
    }


def _pool_fields(engine: Engine) -> dict[str, int]:
    pool: Any = engine.pool
    return {
        "pool_size": int(pool.size()),
        "checked_out": int(pool.checkedout()),
        "overflow": int(pool.overflow()),
    }


def log_pool_checkout_timeout() -> None:
    from core.config import engine

    logger.error(
        "database_pool_checkout_failed",
        extra={
            "event": "database_error",
            "operation": "connection_pool_checkout",
            "outcome": "failure",
            "error_category": "pool_checkout_timeout",
            **_pool_fields(engine),
        },
    )


def instrument_engine(engine: Engine) -> None:
    if getattr(engine, "_educycle_observability_installed", False):
        return
    engine._educycle_observability_installed = True

    def before_cursor_execute(connection, cursor, statement, parameters, context, executemany) -> None:
        context._educycle_query_started = time.perf_counter()

    def after_cursor_execute(connection, cursor, statement, parameters, context, executemany) -> None:
        started = getattr(context, "_educycle_query_started", None)
        if started is None:
            return
        duration_ms = (time.perf_counter() - started) * 1000
        if duration_ms < _slow_query_threshold_ms():
            return
        logger.warning(
            "database_slow_query",
            extra={
                "event": "database_slow_query",
                "operation": "sql_execution",
                "outcome": "slow",
                "query_name": _safe_query_name(statement),
                "duration_ms": round(duration_ms, 3),
            },
        )

    def handle_error(exception_context) -> None:
        original_exception = exception_context.original_exception
        if not isinstance(original_exception, BaseException):
            return
        logger.error(
            "database_operation_failed",
            extra={
                "event": "database_error",
                "outcome": "failure",
                **_database_error_fields(exception_context),
                **_pool_fields(engine),
            },
        )

    def invalidate(dbapi_connection, connection_record, exception) -> None:
        logger.warning(
            "database_connection_invalidated",
            extra={
                "event": "database_connection_invalidated",
                "operation": "connection_pool",
                "outcome": "invalidated",
                "error_category": database_error_category(exception) if exception else "unknown",
                **_pool_fields(engine),
            },
        )

    event.listen(engine, "before_cursor_execute", before_cursor_execute)
    event.listen(engine, "after_cursor_execute", after_cursor_execute)
    event.listen(engine, "handle_error", handle_error)
    event.listen(engine.pool, "invalidate", invalidate)