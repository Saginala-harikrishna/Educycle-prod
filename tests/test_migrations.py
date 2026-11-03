from __future__ import annotations

import ast
import os
import runpy
from pathlib import Path

import pytest
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import UniqueConstraint, create_engine, inspect, text
from sqlalchemy.engine import make_url

import models  # noqa: F401
from alembic import command
from db.base import Base
from db.check_schema import schema_differences
from db.migration_support import (
    acquire_migration_lock,
    database_url_from_environment,
    include_migration_object,
    release_migration_lock,
)

ROOT = Path(__file__).resolve().parents[1]
REVISION_IDS = ["202611020001", "202611020002", "202611020003"]


def alembic_config() -> Config:
    return Config(str(ROOT / "alembic.ini"))


def test_alembic_configuration_and_model_registry() -> None:
    config = alembic_config()
    scripts = ScriptDirectory.from_config(config)

    assert Path(scripts.dir) == ROOT / "alembic"
    assert set(Base.metadata.tables) == {
        "categories",
        "colleges",
        "users",
        "listings",
        "listing_images",
        "user_browse_colleges",
        "reports",
        "carts",
        "cart_items",
        "support_tickets",
        "email_verification_otps",
        "pending_email_verifications",
        "pending_telegram_verifications",
        "password_reset_otps",
        "rate_limit_buckets",
    }
    assert scripts.get_current_head() == REVISION_IDS[-1]
    assert [revision.revision for revision in reversed(list(scripts.walk_revisions("base", "heads")))] == REVISION_IDS


def test_support_ticket_ticket_number_has_one_named_unique_constraint(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    table = Base.metadata.tables["support_tickets"]
    ticket_number_constraints = [
        constraint
        for constraint in table.constraints
        if isinstance(constraint, UniqueConstraint)
        and tuple(column.name for column in constraint.columns) == ("ticket_number",)
    ]

    assert len(ticket_number_constraints) == 1
    assert ticket_number_constraints[0].name == "uq_support_tickets_ticket_number"

    baseline_path = ROOT / "alembic/versions/202611020001_reviewed_application_schema_baseline.py"
    baseline_tree = ast.parse(baseline_path.read_text(encoding="utf-8"))
    support_ticket_table = next(
        call
        for call in ast.walk(baseline_tree)
        if isinstance(call, ast.Call)
        and isinstance(call.func, ast.Attribute)
        and call.func.attr == "create_table"
        and call.args
        and isinstance(call.args[0], ast.Constant)
        and call.args[0].value == "support_tickets"
    )
    baseline_ticket_number_constraints = []
    for element in support_ticket_table.args[1:]:
        if not (
            isinstance(element, ast.Call)
            and isinstance(element.func, ast.Attribute)
            and element.func.attr == "UniqueConstraint"
            and element.args
            and ast.literal_eval(element.args[0]) == "ticket_number"
        ):
            continue
        name = next(
            (ast.literal_eval(keyword.value) for keyword in element.keywords if keyword.arg == "name"),
            None,
        )
        baseline_ticket_number_constraints.append(name)

    assert baseline_ticket_number_constraints == ["uq_support_tickets_ticket_number"]


def test_migration_target_requires_explicit_approval(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("EDUCYCLE_MIGRATION_TARGET", raising=False)
    monkeypatch.delenv("EDUCYCLE_PRODUCTION_MIGRATIONS_APPROVED", raising=False)
    with pytest.raises(RuntimeError, match="EDUCYCLE_MIGRATION_TARGET"):
        database_url_from_environment()

    monkeypatch.setenv("EDUCYCLE_MIGRATION_TARGET", "production")
    with pytest.raises(RuntimeError, match="PRODUCTION_MIGRATIONS_APPROVED"):
        database_url_from_environment()

    monkeypatch.setenv("EDUCYCLE_PRODUCTION_MIGRATIONS_APPROVED", "true")
    monkeypatch.setenv("DB_USER", "migration-test")
    monkeypatch.setenv("DB_PASSWORD", "local-only")
    monkeypatch.setenv("DB_HOST", "127.0.0.1")
    monkeypatch.setenv("DB_NAME", "test_educycle_migrations")
    with pytest.raises(RuntimeError, match="expected database host and name"):
        database_url_from_environment()
    monkeypatch.setenv("EDUCYCLE_PRODUCTION_DATABASE_HOST", "127.0.0.1")
    monkeypatch.setenv("EDUCYCLE_PRODUCTION_DATABASE_NAME", "test_educycle_migrations")
    url = database_url_from_environment()
    assert url.database == "test_educycle_migrations"
    assert url.host == "127.0.0.1"


def test_legacy_revisions_refuse_automatic_downgrade() -> None:
    rate_limit_revision = runpy.run_path(
        str(ROOT / "alembic/versions/202611020002_rate_limit_buckets.py")
    )
    trigram_revision = runpy.run_path(
        str(ROOT / "alembic/versions/202611020003_listing_trigram_indexes.py")
    )

    with pytest.raises(RuntimeError, match="Automatic downgrade is disabled for rate-limit"):
        rate_limit_revision["downgrade"]()
    with pytest.raises(RuntimeError, match="Automatic downgrade is disabled for trigram"):
        trigram_revision["downgrade"]()


def test_postgresql_migration_lock_serializes_sessions(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    engine, _ = _migration_database(monkeypatch)
    try:
        with engine.connect() as first, engine.connect() as second:
            acquire_migration_lock(first)
            acquired_by_second = second.execute(
                text("SELECT pg_try_advisory_lock(731942081)")
            ).scalar_one()
            assert not acquired_by_second
            second.rollback()
            release_migration_lock(first)
            acquired_by_second = second.execute(
                text("SELECT pg_try_advisory_lock(731942081)")
            ).scalar_one()
            assert acquired_by_second
            second.execute(text("SELECT pg_advisory_unlock(731942081)"))
            second.commit()
    finally:
        engine.dispose()


def _migration_database(monkeypatch: pytest.MonkeyPatch):
    database_url = os.getenv("TEST_MIGRATION_DATABASE_URL")
    if not database_url:
        pytest.skip("Set TEST_MIGRATION_DATABASE_URL to a dedicated loopback PostgreSQL database")

    url = make_url(database_url)
    database_name = (url.database or "").lower()
    if not (database_name.startswith("test_") or database_name.endswith("_test")):
        pytest.fail("TEST_MIGRATION_DATABASE_URL database name must start with 'test_' or end with '_test'")
    if url.host not in {"localhost", "127.0.0.1", "::1"}:
        pytest.fail("Migration tests only accept loopback PostgreSQL hosts")
    other_test_url = os.getenv("TEST_DATABASE_URL")
    if other_test_url and make_url(other_test_url).render_as_string(hide_password=False) == database_url:
        pytest.fail("Migration tests require a dedicated database separate from TEST_DATABASE_URL")

    monkeypatch.setenv("DB_USER", url.username or "")
    monkeypatch.setenv("DB_PASSWORD", url.password or "")
    monkeypatch.setenv("DB_HOST", url.host or "localhost")
    monkeypatch.setenv("DB_PORT", str(url.port or 5432))
    monkeypatch.setenv("DB_NAME", url.database or "")
    monkeypatch.setenv("EDUCYCLE_MIGRATION_TARGET", "test")
    engine = create_engine(url)
    return engine, url


def _reset_public_schema(engine) -> None:
    with engine.begin() as connection:
        connection.exec_driver_sql("DROP SCHEMA IF EXISTS public CASCADE")
        connection.exec_driver_sql("CREATE SCHEMA public")


def _recorded_revision(engine) -> str:
    with engine.connect() as connection:
        return connection.execute(text("SELECT version_num FROM public.alembic_version")).scalar_one()


def _assert_metadata_matches(engine) -> None:
    with engine.connect() as connection:
        differences = compare_metadata(
            MigrationContext.configure(
                connection,
                opts={
                    "compare_type": True,
                    "include_object": include_migration_object,
                },
            ),
            Base.metadata,
        )
    assert differences == []


def _assert_trigram_indexes(engine) -> None:
    with engine.connect() as connection:
        indexes = connection.execute(
            text(
                "SELECT index_class.relname, index_info.indisvalid, access_method.amname, "
                "operator_class.opcname, attribute.attname "
                "FROM pg_index AS index_info "
                "JOIN pg_class AS index_class ON index_class.oid = index_info.indexrelid "
                "JOIN pg_class AS table_class ON table_class.oid = index_info.indrelid "
                "JOIN pg_namespace AS table_schema ON table_schema.oid = table_class.relnamespace "
                "JOIN pg_am AS access_method ON access_method.oid = index_class.relam "
                "JOIN pg_opclass AS operator_class ON operator_class.oid = index_info.indclass[0] "
                "JOIN pg_attribute AS attribute "
                "ON attribute.attrelid = table_class.oid AND attribute.attnum = index_info.indkey[0] "
                "WHERE table_schema.nspname = 'public' AND table_class.relname = 'listings' "
                "AND index_class.relname IN ('idx_listings_title_trgm', 'idx_listings_description_trgm')"
            )
        ).all()
        assert {(row.relname, row.indisvalid, row.amname, row.opcname, row.attname) for row in indexes} == {
            ("idx_listings_title_trgm", True, "gin", "gin_trgm_ops", "title"),
            ("idx_listings_description_trgm", True, "gin", "gin_trgm_ops", "description"),
        }
        assert connection.execute(
            text("SELECT count(*) FROM pg_extension WHERE extname = 'pg_trgm'")
        ).scalar_one() == 1


def test_empty_upgrade_legacy_adoption_tracking_and_failure_recovery(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    engine, _ = _migration_database(monkeypatch)
    config = alembic_config()
    try:
        _reset_public_schema(engine)
        command.upgrade(config, "head")
        assert _recorded_revision(engine) == REVISION_IDS[-1]
        _assert_metadata_matches(engine)
        assert set(Base.metadata.tables).issubset(inspect(engine).get_table_names(schema="public"))
        _assert_trigram_indexes(engine)

        command.upgrade(config, "head")
        assert _recorded_revision(engine) == REVISION_IDS[-1]

        _reset_public_schema(engine)
        app_tables = [table for table in Base.metadata.sorted_tables if table.name != "rate_limit_buckets"]
        Base.metadata.create_all(engine, tables=app_tables)
        with engine.begin() as connection:
            connection.exec_driver_sql(
                "CREATE TABLE public.rate_limit_buckets ("
                "key VARCHAR(64) PRIMARY KEY, "
                "window_started_at TIMESTAMPTZ NOT NULL, "
                "request_count INTEGER NOT NULL CHECK (request_count > 0), "
                "expires_at TIMESTAMPTZ NOT NULL)"
            )
            connection.exec_driver_sql(
                "CREATE INDEX idx_rate_limit_buckets_expires_at "
                "ON public.rate_limit_buckets (expires_at)"
            )

        with engine.connect() as connection:
            assert schema_differences(connection) == []
        command.stamp(config, REVISION_IDS[0])
        assert _recorded_revision(engine) == REVISION_IDS[0]
        command.upgrade(config, "head")
        assert _recorded_revision(engine) == REVISION_IDS[-1]
        _assert_metadata_matches(engine)
        _assert_trigram_indexes(engine)

        with pytest.raises(RuntimeError, match="Automatic downgrade is disabled for trigram"):
            command.downgrade(config, REVISION_IDS[1])
        assert _recorded_revision(engine) == REVISION_IDS[-1]
        assert inspect(engine).has_table("rate_limit_buckets", schema="public")
        _assert_trigram_indexes(engine)

        _reset_public_schema(engine)
        command.upgrade(config, REVISION_IDS[0])
        with engine.begin() as connection:
            connection.exec_driver_sql("CREATE TABLE public.collision_owner (expires_at TIMESTAMPTZ)")
            connection.exec_driver_sql(
                "CREATE INDEX idx_rate_limit_buckets_expires_at ON public.collision_owner (expires_at)"
            )
        with pytest.raises(RuntimeError, match="already used by another database object"):
            command.upgrade(config, REVISION_IDS[1])
        assert _recorded_revision(engine) == REVISION_IDS[0]
        with engine.begin() as connection:
            connection.exec_driver_sql("DROP TABLE public.collision_owner")
        command.upgrade(config, REVISION_IDS[1])

        _reset_public_schema(engine)
        command.upgrade(config, REVISION_IDS[0])
        with engine.begin() as connection:
            connection.exec_driver_sql(
                "CREATE TABLE public.rate_limit_buckets ("
                "key VARCHAR(64) PRIMARY KEY, "
                "window_started_at TIMESTAMPTZ NOT NULL, "
                "request_count INTEGER NOT NULL CHECK (request_count > 0), "
                "expires_at TIMESTAMPTZ NOT NULL)"
            )
            connection.exec_driver_sql(
                "CREATE INDEX idx_rate_limit_buckets_expires_at "
                "ON public.rate_limit_buckets (expires_at) WHERE expires_at IS NOT NULL"
            )
        with pytest.raises(RuntimeError, match="incompatible definition"):
            command.upgrade(config, REVISION_IDS[1])
        assert _recorded_revision(engine) == REVISION_IDS[0]

        _reset_public_schema(engine)
        command.upgrade(config, REVISION_IDS[1])
        with engine.begin() as connection:
            connection.exec_driver_sql("CREATE TABLE public.collision_owner (title TEXT)")
            connection.exec_driver_sql(
                "CREATE INDEX idx_listings_title_trgm ON public.collision_owner (title)"
            )
        with pytest.raises(RuntimeError, match="already used by another database object"):
            command.upgrade(config, "head")
        assert _recorded_revision(engine) == REVISION_IDS[1]
        with engine.begin() as connection:
            connection.exec_driver_sql("DROP TABLE public.collision_owner")

        with engine.begin() as connection:
            connection.exec_driver_sql(
                "CREATE INDEX idx_listings_title_trgm ON public.listings USING btree (title)"
            )
        with pytest.raises(RuntimeError, match="incompatible definition"):
            command.upgrade(config, "head")
        assert _recorded_revision(engine) == REVISION_IDS[1]

        with engine.begin() as connection:
            connection.exec_driver_sql("DROP INDEX public.idx_listings_title_trgm")
        command.upgrade(config, "head")
        assert _recorded_revision(engine) == REVISION_IDS[-1]
        _assert_trigram_indexes(engine)
    finally:
        engine.dispose()