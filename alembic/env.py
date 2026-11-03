from logging.config import fileConfig

from sqlalchemy import create_engine
from sqlalchemy.pool import NullPool

import models  # noqa: F401
from alembic import context
from db.base import Base
from db.migration_support import (
    acquire_migration_lock,
    database_url_from_environment,
    include_migration_object,
    release_migration_lock,
)

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    context.configure(
        url=database_url_from_environment(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
        include_object=include_migration_object,
        version_table_schema="public",
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    engine = create_engine(database_url_from_environment(), poolclass=NullPool)
    try:
        with engine.connect() as connection:
            acquire_migration_lock(connection)
            try:
                context.configure(
                    connection=connection,
                    target_metadata=target_metadata,
                    compare_type=True,
                    include_object=include_migration_object,
                    version_table_schema="public",
                )
                with context.begin_transaction():
                    context.run_migrations()
            finally:
                release_migration_lock(connection)
    finally:
        engine.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()