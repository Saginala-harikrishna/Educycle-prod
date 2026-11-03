"""Create and verify the rate-limit bucket table and expiry index.

Revision ID: 202611020002
Revises: 202611020001
"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "202611020002"
down_revision: str | None = "202611020001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TABLE = "rate_limit_buckets"
INDEX = "idx_rate_limit_buckets_expires_at"
CHECK = "ck_rate_limit_buckets_positive_count"


def _column_definitions() -> dict[str, tuple[str, int | None, bool]]:
    result = op.get_bind().execute(
        sa.text(
            "SELECT column_name, data_type, character_maximum_length, is_nullable "
            "FROM information_schema.columns "
            "WHERE table_schema = 'public' AND table_name = :table"
        ),
        {"table": TABLE},
    )
    return {
        row.column_name: (
            row.data_type,
            row.character_maximum_length,
            row.is_nullable == "YES",
        )
        for row in result
    }


def _validate_table() -> None:
    expected = {
        "key": ("character varying", 64, False),
        "window_started_at": ("timestamp with time zone", None, False),
        "request_count": ("integer", None, False),
        "expires_at": ("timestamp with time zone", None, False),
    }
    if _column_definitions() != expected:
        raise RuntimeError("Existing public.rate_limit_buckets has an incompatible definition")

    primary_key = op.get_bind().execute(
        sa.text(
            "SELECT array_agg(attribute.attname ORDER BY key_column.ordinality) "
            "FROM pg_constraint AS constraint_info "
            "JOIN unnest(constraint_info.conkey) WITH ORDINALITY AS key_column(attnum, ordinality) ON true "
            "JOIN pg_attribute AS attribute "
            "ON attribute.attrelid = constraint_info.conrelid AND attribute.attnum = key_column.attnum "
            "WHERE constraint_info.conrelid = to_regclass('public.rate_limit_buckets') "
            "AND constraint_info.contype = 'p'"
        )
    ).scalar_one_or_none()
    if primary_key != ["key"]:
        raise RuntimeError("Existing public.rate_limit_buckets primary key is incompatible")

    checks = op.get_bind().execute(
        sa.text(
            "SELECT conname, pg_get_constraintdef(oid) AS definition "
            "FROM pg_constraint "
            "WHERE conrelid = to_regclass('public.rate_limit_buckets') AND contype = 'c'"
        )
    ).all()
    normalized = {
        "".join(character.lower() for character in row.definition if character not in " ()\"")
        for row in checks
    }
    if "checkrequest_count>0" not in normalized:
        invalid_rows = op.get_bind().execute(
            sa.text("SELECT EXISTS (SELECT 1 FROM public.rate_limit_buckets WHERE request_count <= 0)")
        ).scalar_one()
        if invalid_rows:
            raise RuntimeError("Existing rate-limit rows violate the positive request-count check")
        if any(row.conname == CHECK for row in checks):
            raise RuntimeError("Existing rate-limit check constraint has an incompatible definition")
        op.create_check_constraint(CHECK, TABLE, "request_count > 0", schema="public")


def _validate_expiry_index() -> bool:
    result = op.get_bind().execute(
        sa.text(
            "SELECT index_info.indisvalid, index_info.indisready, index_info.indisunique, "
            "bool_and(index_info.indpred IS NULL) AS no_predicate, "
            "bool_and(index_info.indexprs IS NULL) AS no_expressions, "
            "max(index_info.indnatts) AS attribute_count, "
            "max(index_info.indnkeyatts) AS key_count, "
            "max(index_info.indoption[0]) AS sort_options, "
            "access_method.amname, array_agg(attribute.attname ORDER BY key_column.ordinality) AS columns "
            "FROM pg_class AS index_class "
            "JOIN pg_namespace AS index_schema ON index_schema.oid = index_class.relnamespace "
            "JOIN pg_index AS index_info ON index_info.indexrelid = index_class.oid "
            "JOIN pg_class AS table_class ON table_class.oid = index_info.indrelid "
            "JOIN pg_namespace AS table_schema ON table_schema.oid = table_class.relnamespace "
            "JOIN pg_am AS access_method ON access_method.oid = index_class.relam "
            "JOIN unnest(index_info.indkey) WITH ORDINALITY AS key_column(attnum, ordinality) "
            "ON key_column.ordinality <= index_info.indnkeyatts "
            "JOIN pg_attribute AS attribute "
            "ON attribute.attrelid = table_class.oid AND attribute.attnum = key_column.attnum "
            "WHERE index_schema.nspname = 'public' AND index_class.relname = :index "
            "AND table_schema.nspname = 'public' AND table_class.relname = 'rate_limit_buckets' "
            "GROUP BY index_info.indisvalid, index_info.indisready, index_info.indisunique, "
            "access_method.amname"
        ),
        {"index": INDEX},
    ).first()
    if result is None:
        collision = op.get_bind().execute(
            sa.text(
                "SELECT relation.relkind "
                "FROM pg_class AS relation "
                "JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace "
                "WHERE namespace.nspname = 'public' AND relation.relname = :index"
            ),
            {"index": INDEX},
        ).scalar_one_or_none()
        if collision is not None:
            raise RuntimeError(
                "public.idx_rate_limit_buckets_expires_at is already used by another database object"
            )
        return False
    if (
        not result.indisvalid
        or not result.indisready
        or result.indisunique
        or not result.no_predicate
        or not result.no_expressions
        or result.attribute_count != 1
        or result.key_count != 1
        or result.sort_options != 0
        or result.amname != "btree"
        or result.columns != ["expires_at"]
    ):
        raise RuntimeError("Existing rate-limit expiry index has an incompatible definition")
    return True


def upgrade() -> None:
    if op.get_context().as_sql:
        op.create_table(
            TABLE,
            sa.Column("key", sa.String(length=64), nullable=False),
            sa.Column("window_started_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("request_count", sa.Integer(), nullable=False),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
            sa.CheckConstraint("request_count > 0", name=CHECK),
            sa.PrimaryKeyConstraint("key"),
            schema="public",
        )
        op.create_index(INDEX, TABLE, ["expires_at"], schema="public")
        return

    exists = op.get_bind().execute(
        sa.text("SELECT to_regclass('public.rate_limit_buckets') IS NOT NULL")
    ).scalar_one()
    if not exists:
        op.create_table(
            TABLE,
            sa.Column("key", sa.String(length=64), nullable=False),
            sa.Column("window_started_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("request_count", sa.Integer(), nullable=False),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
            sa.CheckConstraint("request_count > 0", name=CHECK),
            sa.PrimaryKeyConstraint("key"),
            schema="public",
        )
    else:
        _validate_table()

    if not _validate_expiry_index():
        op.create_index(INDEX, TABLE, ["expires_at"], schema="public")


def downgrade() -> None:
    raise RuntimeError(
        "Automatic downgrade is disabled for rate-limit migration. "
        "Review table and index ownership before manual rollback."
    )