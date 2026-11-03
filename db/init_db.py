from pathlib import Path

from alembic.config import Config

from alembic import command


def create_tables() -> None:
    config = Config(str(Path(__file__).resolve().parent.parent / "alembic.ini"))
    command.upgrade(config, "head")


if __name__ == "__main__":
    create_tables()
    print("EduCycle database migrations applied successfully.")
