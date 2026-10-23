from sqlalchemy import text

from core.config import engine
from db.base import Base
import models  # noqa: F401 — registers all models with Base.metadata


def create_tables() -> None:
    with engine.begin() as connection:
        connection.execute(text("CREATE SCHEMA IF NOT EXISTS public"))
        Base.metadata.create_all(bind=connection)
        connection.execute(
            text(
                "ALTER TABLE public.users "
                "ADD COLUMN IF NOT EXISTS college_id UUID "
                "REFERENCES public.colleges(id) ON DELETE SET NULL"
            )
        )
        connection.execute(
            text(
                "ALTER TABLE public.users "
                "ADD COLUMN IF NOT EXISTS email_verified BOOLEAN "
                "NOT NULL DEFAULT FALSE"
            )
        )
        connection.execute(
            text(
                "ALTER TABLE public.users "
                "ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ"
            )
        )
        connection.execute(
            text(
                "ALTER TABLE public.users "
                "ADD COLUMN IF NOT EXISTS token_version INTEGER "
                "NOT NULL DEFAULT 0"
            )
        )


if __name__ == "__main__":
    create_tables()
    print("EduCycle database tables created successfully.")
