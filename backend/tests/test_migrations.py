"""The migrations build exactly the tables that backend/crm/tables.py describes."""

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
