import hashlib
import hmac
import logging
import os
import secrets
from datetime import UTC, datetime, timedelta

from sqlalchemy import case, delete
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from core.logging_config import timed_stage
from models.rate_limit_bucket import RateLimitBucket

logger = logging.getLogger(__name__)


def enforce_rate_limits(db, action: str, *rules: tuple[str, int, int]) -> None:
    for identifier, limit, window_seconds in rules:
        if not consume_rate_limit(
            db,
            action=action,
            identifier=identifier,
            limit=limit,
            window_seconds=window_seconds,
        ):
            logger.warning("Rate limit exceeded: action=%s", action)
            from fastapi import HTTPException, status

            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please try again later.",
                headers={"Retry-After": str(window_seconds)},
            )

def consume_rate_limit(
    db: Session,
    *,
    action: str,
    identifier: str,
    limit: int,
    window_seconds: int,
) -> bool:
    with timed_stage("rate_limit.prepare"):
        secret = os.getenv("RATE_LIMIT_HASH_SECRET") or os.getenv("JWT_SECRET_KEY")
        if not secret:
            raise RuntimeError("RATE_LIMIT_HASH_SECRET is not configured")

        digest = hmac.new(
            secret.encode("utf-8"),
            f"{action}:{identifier}".encode(),
            hashlib.sha256,
        ).hexdigest()
        now = datetime.now(UTC)
        window_start = datetime.fromtimestamp(
            int(now.timestamp()) // window_seconds * window_seconds,
            tz=UTC,
        )
        window_end = window_start + timedelta(seconds=window_seconds)

        statement = insert(RateLimitBucket).values(
            key=digest,
            window_started_at=window_start,
            request_count=1,
            expires_at=window_end + timedelta(days=1),
        )
        statement = statement.on_conflict_do_update(
            index_elements=[RateLimitBucket.key],
            set_={
                "window_started_at": window_start,
                "request_count": case(
                    (
                        RateLimitBucket.window_started_at == window_start,
                        RateLimitBucket.request_count + 1,
                    ),
                    else_=1,
                ),
                "expires_at": window_end + timedelta(days=1),
            },
        ).returning(RateLimitBucket.request_count)

    try:
        with timed_stage("rate_limit.connection_checkout"):
            db.connection()
        with timed_stage("rate_limit.upsert_execute"):
            result = db.execute(statement)
        with timed_stage("rate_limit.upsert_result_fetch"):
            count = result.scalar()
        with timed_stage("rate_limit.cleanup_check"):
            cleanup_due = secrets.randbelow(100) == 0
        if cleanup_due:
            with timed_stage("rate_limit.cleanup_execute"):
                db.execute(
                    delete(RateLimitBucket).where(
                        RateLimitBucket.expires_at < now
                    )
                )
        with timed_stage("rate_limit.transaction_commit"):
            db.commit()
    except Exception:
        with timed_stage("rate_limit.rollback"):
            db.rollback()
        raise

    return count is not None and count <= limit and now < window_end

