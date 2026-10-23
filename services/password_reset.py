import hashlib
import hmac
import logging
import os
import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from core.email import send_password_reset_otp_email
from core.security import hash_password
from models.password_reset_otp import PasswordResetOTP
from models.users import User


OTP_TTL_MINUTES = 5
OTP_RESEND_COOLDOWN_SECONDS = 60
OTP_MAX_ATTEMPTS = 5
logger = logging.getLogger(__name__)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _hash_otp(user_id: str, otp: str) -> str:
    secret = os.getenv("EMAIL_OTP_SECRET")
    if not secret:
        raise RuntimeError("EMAIL_OTP_SECRET is not configured")
    message = f"password-reset:{user_id}:{otp}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), message, hashlib.sha256).hexdigest()


async def issue_password_reset_otp(db: Session, email: str) -> None:
    normalized_email = email.strip().lower()
    now = _now()
    user = db.scalar(
        select(User)
        .where(User.email == normalized_email, User.status == "active")
        .with_for_update()
    )
    if user is None:
        return

    latest = db.scalar(
        select(PasswordResetOTP)
        .where(PasswordResetOTP.user_id == user.id)
        .order_by(PasswordResetOTP.created_at.desc())
        .limit(1)
        .with_for_update()
    )
    if latest and latest.created_at and now - _as_utc(latest.created_at) < timedelta(
        seconds=OTP_RESEND_COOLDOWN_SECONDS
    ):
        return

    if latest and latest.used_at is None:
        latest.used_at = now

    otp = f"{secrets.randbelow(1_000_000):06d}"
    verification = PasswordResetOTP(
        user_id=user.id,
        otp_hash=_hash_otp(str(user.id), otp),
        expires_at=now + timedelta(minutes=OTP_TTL_MINUTES),
    )
    db.add(verification)
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise

    try:
        await send_password_reset_otp_email(user.email, otp)
    except Exception:
        verification.used_at = _now()
        try:
            db.commit()
        except Exception:
            db.rollback()
        logger.exception("Failed to deliver password reset code")


def reset_password(
    db: Session,
    email: str,
    otp: str,
    new_password: str,
) -> bool:
    normalized_email = email.strip().lower()
    now = _now()
    user = db.scalar(
        select(User)
        .where(User.email == normalized_email, User.status == "active")
        .with_for_update()
    )
    if user is None:
        return False

    verification = db.scalar(
        select(PasswordResetOTP)
        .where(
            PasswordResetOTP.user_id == user.id,
            PasswordResetOTP.used_at.is_(None),
        )
        .order_by(PasswordResetOTP.created_at.desc())
        .limit(1)
        .with_for_update()
    )
    if verification is None:
        return False

    if (
        verification.attempt_count >= OTP_MAX_ATTEMPTS
        or _as_utc(verification.expires_at) <= now
    ):
        verification.used_at = now
        db.commit()
        return False

    if not hmac.compare_digest(
        verification.otp_hash,
        _hash_otp(str(user.id), otp),
    ):
        verification.attempt_count += 1
        if verification.attempt_count >= OTP_MAX_ATTEMPTS:
            verification.used_at = now
        db.commit()
        return False

    verification.used_at = now
    user.password_hash = hash_password(new_password)
    user.token_version += 1
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise
    return True