"""The migrations build exactly the tables that backend/crm/tables.py describes."""

import importlib
from types import SimpleNamespace

from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import create_engine

from backend import auth  # noqa: F401
from backend.crm import tables  # noqa: F401
from backend.database import metadata, migrate


def test_the_migrations_match_the_tables(tmp_path):
    fresh = create_engine(f"sqlite:///{tmp_path / 'fresh.db'}")
    with fresh.begin() as db:
        migrate(db)
        differences = compare_metadata(MigrationContext.configure(db, opts={"compare_type": True}), metadata)
    assert differences == []


def test_migrating_again_changes_nothing(tmp_path):
    fresh = create_engine(f"sqlite:///{tmp_path / 'fresh.db'}")
    with fresh.begin() as db:
        migrate(db)
    with fresh.begin() as db:
        migrate(db)


def row_level_security():
    return importlib.import_module("backend.migrations.versions.0002_row_level_security")


def test_every_table_has_row_level_security():
    """Supabase's API would otherwise show a table to anyone with the publishable key."""
    assert set(metadata.tables) | {"alembic_version"} == set(row_level_security().TABLES)


def statements_on(dialect: str, monkeypatch) -> list[str]:
    migration = row_level_security()
    statements: list[str] = []
    fake = SimpleNamespace(
        get_bind=lambda: SimpleNamespace(dialect=SimpleNamespace(name=dialect)),
        execute=lambda statement: statements.append(str(statement)),
    )
    monkeypatch.setattr(migration, "op", fake)
    migration.upgrade()
    return statements


def test_row_level_security_is_turned_on_only_on_postgres(monkeypatch):
    assert statements_on("sqlite", monkeypatch) == []
    statements = statements_on("postgresql", monkeypatch)
    assert len(statements) == len(row_level_security().TABLES)
    assert all(s.endswith("ENABLE ROW LEVEL SECURITY") for s in statements)
