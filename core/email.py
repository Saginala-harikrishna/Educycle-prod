
import logging
import os
import time
from email.message import EmailMessage
from pathlib import Path

import aiosmtplib
from dotenv import load_dotenv
from jinja2 import Environment, FileSystemLoader, select_autoescape

from core.logging_config import error_category

BASE_DIR = Path(__file__).resolve().parent.parent
TEMPLATE_DIR = BASE_DIR / "templates" / "emails"

load_dotenv(BASE_DIR / ".env")

template_env = Environment(
    loader=FileSystemLoader(TEMPLATE_DIR),
    autoescape=select_autoescape(["html", "xml"]),
)
logger = logging.getLogger(__name__)


async def send_email(
    recipient: str,
    subject: str,
    body: str,
    html_body: str | None = None,
    *,
    operation: str = "email",
) -> None:
    message = EmailMessage()
    message["From"] = os.environ["EMAIL_FROM"]
    message["To"] = recipient
    message["Subject"] = subject

    # Always include a plain-text fallback.
    message.set_content(body)

    if html_body:
        message.add_alternative(html_body, subtype="html")

    started = time.perf_counter()
    try:
        await aiosmtplib.send(
            message,
            hostname=os.environ["SMTP_HOST"],
            port=int(os.environ.get("SMTP_PORT", "587")),
            username=os.environ["SMTP_USERNAME"],
            password=os.environ["SMTP_PASSWORD"],
            start_tls=True,
            timeout=20,
        )
    except Exception as exc:
        logger.error(
            "smtp_operation_failed",
            extra={
                "event": "smtp_operation",
                "operation": operation,
                "outcome": "failure",
                "duration_ms": round((time.perf_counter() - started) * 1000, 3),
                "error_category": error_category(exc),
            },
        )
        raise
    logger.info(
        "smtp_operation_succeeded",
        extra={
            "event": "smtp_operation",
            "operation": operation,
            "outcome": "success",
            "duration_ms": round((time.perf_counter() - started) * 1000, 3),
        },
    )


async def send_otp_email(recipient: str, otp: str) -> None:
    template = template_env.get_template("otp_verification.html")
    html_body = template.render(otp=otp)

    await send_email(
        recipient=recipient,
        subject="Your EduCycle verification code",
        body=(
            f"Your EduCycle verification code is {otp}.\n\n"
            "It expires in 5 minutes. If you did not request this code, "
            "you can ignore this email."
        ),
        html_body=html_body,
        operation="registration_otp",
    )


async def send_password_reset_otp_email(recipient: str, otp: str) -> None:
    template = template_env.get_template("password_reset_otp.html")
    html_body = template.render(otp=otp)

    await send_email(
        recipient=recipient,
        subject="Reset your EduCycle password",
        body=(
            f"Your EduCycle password reset code is {otp}.\n\n"
            "It expires in 5 minutes. If you did not request a password reset, "
            "you can ignore this email."
        ),
        html_body=html_body,
        operation="password_reset_otp",
    )


async def send_welcome_email(recipient: str, name: str) -> None:
    website_url = os.getenv(
        "EDUCYCLE_FRONTEND_URL",
        os.getenv("FRONTEND_URL", "https://educycle.tech"),
    )
    template = template_env.get_template("welcome_email.html")
    html_body = template.render(
        name=name,
        website_url=website_url,
    )

    text_body = (
        f"Hi {name},\n\n"
        "Welcome to EduCycle!\n\n"
        "Your account has been successfully created. "
        "You can now sign in and explore the campus marketplace.\n\n"
        f"Visit EduCycle: {website_url}\n\n"
        "Happy exploring!\n"
        "Team EduCycle"
    )

    await send_email(
        recipient=recipient,
        subject="Welcome to EduCycle!",
        body=text_body,
        html_body=html_body,
        operation="welcome_email",
    )


async def send_verification_email(
    recipient: str,
    name: str,
    verification_url: str,
) -> None:
    template = template_env.get_template("verify_email.html")

    html_body = template.render(
        name=name,
        verification_url=verification_url,
    )

    text_body = (
        f"Hi {name},\n\n"
        "Welcome to EduCycle! Verify your email using this link:\n\n"
        f"{verification_url}\n\n"
        "This link expires in 30 minutes and can only be used once.\n"
        "If you did not create an account, ignore this email.\n\n"
        "Team EduCycle"
    )

    await send_email(
        recipient=recipient,
        subject="Verify your email address | EduCycle",
        body=text_body,
        html_body=html_body,
        operation="email_verification",
    )
