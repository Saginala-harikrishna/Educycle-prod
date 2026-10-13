
import getpass
import re
import sys
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

# Make the project root importable when running this script.
PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from core.security import hash_password
from db.session import SessionLocal
from models.users import User


def prompt_admin_details():
    """Collect admin details without displaying the password."""

    print("\n=== EduCycle: Initial Admin Setup ===\n")

    full_name = input("Admin full name: ").strip()
    email = input("Admin email: ").strip().lower()

    if not full_name:
        raise ValueError("Full name cannot be empty.")

    if not email or not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+", email
    ):
        raise ValueError("Enter a valid email address.")

    password = getpass.getpass("Admin password (hidden): ")
    confirm_password = getpass.getpass("Confirm password: ")

    if password != confirm_password:
        raise ValueError("Passwords do not match.")

    if len(password) < 12:
        raise ValueError(
            "Password must contain at least 12 characters."
        )

    return full_name, email, password


def create_admin():
    full_name, email, password = prompt_admin_details()

    try:
        with SessionLocal() as db:
            with db.begin():
                # Refuse to create another administrator.
                existing_admin = db.scalar(
                    select(User.id)
                    .where(User.role == "admin")
                    .limit(1)
                )

                if existing_admin is not None:
                    raise RuntimeError(
                        "An administrator already exists. "
                        "No account was created."
                    )

                # Do not silently promote an existing student.
                existing_user = db.scalar(
                    select(User.id)
                    .where(User.email == email)
                    .limit(1)
                )

                if existing_user is not None:
                    raise RuntimeError(
                        "This email is already registered. "
                        "Choose another email or handle the "
                        "existing account through a trusted "
                        "administrative procedure."
                    )

                admin = User(
                    full_name=full_name,
                    email=email,
                    password_hash=hash_password(password),
                    role="admin",
                    status="active",
                )

                db.add(admin)
                db.flush()

                admin_id = admin.id

        print("\nAdmin account created successfully.")
        print(f"Admin email: {email}")
        print(f"Admin ID: {admin_id}")
        print("You can now sign in using your existing login API.")

    except IntegrityError:
        print(
            "\nCreation failed: a database constraint was violated. "
            "An admin may already exist, or the email may be taken."
        )
        print("No partial database transaction was committed.")

    except (ValueError, RuntimeError) as exc:
        print(f"\nSetup stopped: {exc}")


if __name__ == "__main__":
    try:
        create_admin()
    except KeyboardInterrupt:
        print("\nAdmin setup cancelled.")
