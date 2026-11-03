from __future__ import annotations

from alembic.autogenerate import compare_metadata
from alembic.runtime.migration import MigrationContext
from sqlalchemy import create_engine
from sqlalchemy.engine import Connection
from sqlalchemy.pool import NullPool

import models  # noqa: F401
from db.base import Base
from db.migration_support import database_url_from_environment, include_baseline_object


def schema_differences(connection: Connection) -> list[tuple]:
    migration_context = MigrationContext.configure(
        connection,
        opts={
            "compare_type": True,
            "include_object": include_baseline_object,
        },
    )
    return compare_metadata(migration_context, Base.metadata)


def main() -> int:
    engine = create_engine(database_url_from_environment(), poolclass=NullPool)
    try:
        with engine.connect() as connection:
            differences = schema_differences(connection)
    finally:
        engine.dispose()

    if differences:
        print("Schema differs from the reviewed application baseline; do not stamp this database.")
        return 1
    print(
        "Application baseline comparison passed. Verify the rate-limit and trigram migration objects separately before stamping."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())