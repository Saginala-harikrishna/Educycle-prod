from sqlalchemy import text

from core.config import engine
from db.base import Base
import models  # noqa: F401 — registers all models with Base.metadata


def create_tables() -> None:
    with engine.begin() as connection:
        connection.execute(text("CREATE SCHEMA IF NOT EXISTS public"))
        Base.metadata.create_all(bind=connection)


if __name__ == "__main__":
    create_tables()
    print("EduCycle database tables created successfully.")
