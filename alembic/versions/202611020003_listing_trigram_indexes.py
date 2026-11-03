"""Add verified concurrent trigram indexes for listing search.

Revision ID: 202611020003
Revises: 202611020002
"""
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "202611020003"
down_revision: str | None = "202611020002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

INDEXES = (
    ("idx_listings_title_trgm", "title"),
    ("idx_listings_description_trgm", "description"),
)


def _extension_schema() -> str:
    result = op.get_bind().execute(
        sa.text(
            "SELECT namespace.nspname FROM pg_extension AS extension "
            "JOIN pg_namespace AS namespace ON namespace.oid = extension.extnamespace "
            "WHERE extension.extname = 'pg_trgm'"
        )
    ).scalar_one_or_none()
    if result is None:
        raise RuntimeError("pg_trgm extension is unavailable after extension creation")
    return result


def _check_listing_columns() -> None:
    columns = op.get_bind().execute(
        sa.text(
            "SELECT column_name, data_type, character_maximum_length "
            "FROM information_schema.columns "
            "WHERE table_schema = 'public' AND table_name = 'listings' "
            "AND column_name IN ('title', 'description')"
        )
    ).all()
    definitions = {row.column_name: (row.data_type, row.character_maximum_length) for row in columns}
    if definitions.get("title") != ("character varying", 200):
        raise RuntimeError("Expected public.listings.title VARCHAR(200)")
    if definitions.get("description") != ("text", None):
        raise RuntimeError("Expected public.listings.description TEXT")


def _index_state(index_name: str, column_name: str, extension_schema: str) -> str:
    result = op.get_bind().execute(
        sa.text(
            "SELECT index_info.indisvalid, index_info.indisready, index_info.indisunique, "
            "bool_and(index_info.indpred IS NULL) AS no_predicate, "
            "bool_and(index_info.indexprs IS NULL) AS no_expressions, "
            "max(index_info.indnatts) AS attribute_count, "
            "max(index_info.indnkeyatts) AS key_count, "
            "max(index_info.indoption[0]) AS sort_options, "
            "access_method.amname, array_agg(attribute.attname ORDER BY key_column.ordinality) AS columns, "
            "array_agg(operator_schema.nspname ORDER BY key_column.ordinality) AS operator_schemas, "
            "array_agg(operator_class.opcname ORDER BY key_column.ordinality) AS operator_classes "
            "FROM pg_class AS index_class "
            "JOIN pg_namespace AS index_schema ON index_schema.oid = index_class.relnamespace "
            "JOIN pg_index AS index_info ON index_info.indexrelid = index_class.oid "
            "JOIN pg_class AS table_class ON table_class.oid = index_info.indrelid "
            "JOIN pg_namespace AS table_schema ON table_schema.oid = table_class.relnamespace "
            "JOIN pg_am AS access_method ON access_method.oid = index_class.relam "
            "JOIN unnest(index_info.indkey) WITH ORDINALITY AS key_column(attnum, ordinality) "
            "ON key_column.ordinality <= index_info.indnkeyatts "
            "JOIN unnest(index_info.indclass) WITH ORDINALITY AS class_column(opclass_oid, ordinality) "
            "ON class_column.ordinality = key_column.ordinality "
            "JOIN pg_opclass AS operator_class ON operator_class.oid = class_column.opclass_oid "
            "JOIN pg_namespace AS operator_schema ON operator_schema.oid = operator_class.opcnamespace "
            "JOIN pg_attribute AS attribute "
            "ON attribute.attrelid = table_class.oid AND attribute.attnum = key_column.attnum "
            "WHERE index_schema.nspname = 'public' AND index_class.relname = :index "
            "AND table_schema.nspname = 'public' AND table_class.relname = 'listings' "
            "GROUP BY index_info.indisvalid, index_info.indisready, index_info.indisunique, access_method.amname"
        ),
        {"index": index_name},
    ).first()
    if result is None:
        collision = op.get_bind().execute(
            sa.text(
                "SELECT relation.relkind "
                "FROM pg_class AS relation "
                "JOIN pg_namespace AS namespace ON namespace.oid = relation.relnamespace "
                "WHERE namespace.nspname = 'public' AND relation.relname = :index"
            ),
            {"index": index_name},
        ).scalar_one_or_none()
        if collision is not None:
            raise RuntimeError(
                f"public.{index_name} is already used by another database object"
            )
        return "missing"
    if not result.indisvalid or not result.indisready:
        return "invalid"
    if (
        result.indisunique
        or not result.no_predicate
        or not result.no_expressions
        or result.attribute_count != 1
        or result.key_count != 1
        or result.sort_options != 0
        or result.amname != "gin"
        or result.columns != [column_name]
        or result.operator_schemas != [extension_schema]
        or result.operator_classes != ["gin_trgm_ops"]
    ):
        return "incompatible"
    return "valid"


def _quoted(identifier: str) -> str:
    return op.get_bind().dialect.identifier_preparer.quote(identifier)


def _ensure_index(index_name: str, column_name: str, extension_schema: str) -> None:
    state = _index_state(index_name, column_name, extension_schema)
    if state == "incompatible":
        raise RuntimeError(f"Existing public.{index_name} has an incompatible definition")
    if state == "invalid":
        with op.get_context().autocommit_block():
            op.execute(f"DROP INDEX CONCURRENTLY public.{_quoted(index_name)}")
        state = "missing"
    if state == "missing":
        with op.get_context().autocommit_block():
            op.execute(
                f"CREATE INDEX CONCURRENTLY {_quoted(index_name)} "
                f"ON public.listings USING GIN ({_quoted(column_name)} "
                f"{_quoted(extension_schema)}.gin_trgm_ops)"
            )
    if _index_state(index_name, column_name, extension_schema) != "valid":
        raise RuntimeError(f"Concurrent build did not produce a valid public.{index_name}")


def upgrade() -> None:
    if op.get_context().as_sql:
        op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public")
        for index_name, column_name in INDEXES:
            with op.get_context().autocommit_block():
                op.execute(
                    f"CREATE INDEX CONCURRENTLY {_quoted(index_name)} "
                    f"ON public.listings USING GIN ({_quoted(column_name)} public.gin_trgm_ops)"
                )
        return

    _check_listing_columns()
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public")
    extension_schema = _extension_schema()
    for index_name, column_name in INDEXES:
        _ensure_index(index_name, column_name, extension_schema)


def downgrade() -> None:
    raise RuntimeError(
        "Automatic downgrade is disabled for trigram indexes. "
        "Review index ownership before manual rollback."
    )