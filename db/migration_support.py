import os
from typing import Any

from dotenv import load_dotenv
from sqlalchemy import URL, Connection, text

MIGRATION_OWNED_INDEXES = {
    "idx_listings_title_trgm",
    "idx_listings_description_trgm",
}
MIGRATION_TARGETS = {"local", "test", "staging", "production"}
MIGRATION_LOCK_KEY = 731942081


def acquire_migration_lock(connection: Connection) -> None:
    connection.execute(
        text("SELECT pg_advisory_lock(:lock_key)"),
        {"lock_key": MIGRATION_LOCK_KEY},
    )
    connection.commit()


def release_migration_lock(connection: Connection) -> None:
    connection.execute(
        text("SELECT pg_advisory_unlock(:lock_key)"),
        {"lock_key": MIGRATION_LOCK_KEY},
    )
    connection.commit()


def database_url_from_environment() -> URL:
    load_dotenv()
    target = os.getenv("EDUCYCLE_MIGRATION_TARGET", "").strip().lower()
    if target not in MIGRATION_TARGETS:
        raise RuntimeError(
            "Set EDUCYCLE_MIGRATION_TARGET to local, test, staging, or production before running migrations"
        )
    if target == "production" and os.getenv("EDUCYCLE_PRODUCTION_MIGRATIONS_APPROVED") != "true":
        raise RuntimeError(
            "Production migrations require EDUCYCLE_PRODUCTION_MIGRATIONS_APPROVED=true"
        )

    username = os.getenv("DB_USER")
    password = os.getenv("DB_PASSWORD")
    database = os.getenv("DB_NAME")
    host = os.getenv("DB_HOST", "localhost")
    if not username or not password or not database:
        raise RuntimeError("Database settings are incomplete; migration was not started")
    if target in {"local", "test"} and host not in {"localhost", "127.0.0.1", "::1"}:
        raise RuntimeError(f"{target} migrations are restricted to loopback PostgreSQL hosts")
    if target == "test" and not (
        database.lower().startswith("test_") or database.lower().endswith("_test")
    ):
        raise RuntimeError("Test migrations require a test_ prefix or _test suffix database name")
    if target in {"staging", "production"}:
        expected_host = os.getenv(f"EDUCYCLE_{target.upper()}_DATABASE_HOST")
        expected_database = os.getenv(f"EDUCYCLE_{target.upper()}_DATABASE_NAME")
        if not expected_host or not expected_database:
            raise RuntimeError(
                f"{target.title()} migrations require explicit expected database host and name settings"
            )
        if host != expected_host or database != expected_database:
            raise RuntimeError(
                f"Configured DB_HOST and DB_NAME do not match the authorized {target} migration target"
            )
    try:
        port = int(os.getenv("DB_PORT", "5432"))
    except ValueError as exc:
        raise RuntimeError("DB_PORT must be an integer; migration was not started") from exc
    return URL.create(
        "postgresql+psycopg2",
        username=username,
        password=password,
        host=host,
        port=port,
        database=database,
    )


def include_migration_object(
    obj: Any,
    name: str,
    type_: str,
    reflected: bool,
    compare_to: Any | None,
) -> bool:
    if type_ == "table" and name == "alembic_version":
        return False
    return not (type_ == "index" and reflected and name in MIGRATION_OWNED_INDEXES)


def include_baseline_object(
    obj: Any,
    name: str,
    type_: str,
    reflected: bool,
    compare_to: Any | None,
) -> bool:
    if type_ == "table" and name == "rate_limit_buckets":
        return False
    return include_migration_object(obj, name, type_, reflected, compare_to)