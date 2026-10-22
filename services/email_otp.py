import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from core.email import send_otp_email
from models.email_verification_otp import EmailVerificationOTP
from models.users import User

OTP_TTL_MINUTES = 5
OTP_RESEND_COOLDOWN_SECONDS = 60
OTP_MAX_ATTEMPTS = 5


def _get_otp_secret() -> bytes:
    secret = os.environ.get("EMAIL_OTP_SECRET")
    if not secret:
        raise RuntimeError("EMAIL_OTP_SECRET is not configured")
    return secret.encode("utf-8")


def _hash_otp(user_id: str, otp: str) -> str:
    message = f"{user_id}:{otp}".encode("utf-8")
    return hmac.new(
        _get_otp_secret(),
        message,
        hashlib.sha256,
    ).hexdigest()


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


async def issue_email_otp(db: Session, user: User) -> None:
    if user.email_verified:
        raise ValueError("User email is already verified")

    now = _utc_now()
    db.execute(
        select(User.id)
        .where(User.id == user.id)
        .with_for_update()
    ).scalar_one()

    latest = db.scalar(
        select(EmailVerificationOTP)
        .where(EmailVerificationOTP.user_id == user.id)
        .order_by(EmailVerificationOTP.created_at.desc())
        .limit(1)
    )
    if latest and latest.created_at:
        created_at = _as_utc(latest.created_at)
        if now - created_at < timedelta(seconds=OTP_RESEND_COOLDOWN_SECONDS):
            raise ValueError("Please wait before requesting another verification code")

    db.execute(
        update(EmailVerificationOTP)
        .where(
            EmailVerificationOTP.user_id == user.id,
            EmailVerificationOTP.used_at.is_(None),
        )
        .values(used_at=now)
    )

    otp = f"{secrets.randbelow(1_000_000):06d}"
    verification = EmailVerificationOTP(
        user_id=user.id,
        otp_hash=_hash_otp(str(user.id), otp),
        expires_at=now + timedelta(minutes=OTP_TTL_MINUTES),
        created_at=now,
    )
    db.add(verification)
    db.commit()

    try:
        await send_otp_email(recipient=user.email, otp=otp)
    except Exception:
        db.execute(
            update(EmailVerificationOTP)
            .where(EmailVerificationOTP.id == verification.id)
            .values(used_at=_utc_now())
        )
        db.commit()
        raise


def verify_email_otp(db: Session, user: User, otp: str) -> bool:
    now = _utc_now()
    db.execute(
        select(User.id)
        .where(User.id == user.id)
        .with_for_update()
    ).scalar_one()

    verification = db.scalar(
        select(EmailVerificationOTP)
        .where(
            EmailVerificationOTP.user_id == user.id,
            EmailVerificationOTP.used_at.is_(None),
        )
        .order_by(EmailVerificationOTP.created_at.desc())
        .limit(1)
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
    user.email_verified = True
    user.email_verified_at = now
    db.commit()
    return True