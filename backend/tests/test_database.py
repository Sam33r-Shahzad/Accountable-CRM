"""The tests' own database, and ignoring case the same way Postgres does."""

from sqlalchemy import func, select

from backend.database import engine, postgres_url


def test_the_tests_never_use_supabase():
    assert engine.dialect.name == "sqlite"


def test_ignoring_case_works_on_every_letter_not_only_a_to_z():
    with engine.begin() as db:
        assert db.scalar(select(func.lower("ÉMILE Ørsted"))) == "émile ørsted"


def test_supabases_address_uses_psycopg():
    assert postgres_url("postgresql://u:p@host:5432/postgres") == "postgresql+psycopg://u:p@host:5432/postgres"
    assert postgres_url("postgres://u:p@host/db") == "postgresql+psycopg://u:p@host/db"
    assert postgres_url("sqlite:///x.db") == "sqlite:///x.db"
