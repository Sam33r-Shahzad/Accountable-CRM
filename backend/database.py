"""The database connection: Postgres on Supabase, or for the tests a SQLite file of their own."""

import os
import sqlite3
from datetime import UTC
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Connection, DateTime, MetaData, TypeDecorator, create_engine, event

metadata = MetaData()


def postgres_url(url: str) -> str:
    """Supabase gives a plain postgresql:// address. SQLAlchemy needs to be told to use psycopg 3 for it."""
    for scheme in ("postgresql://", "postgres://"):
        if url.startswith(scheme):
            return "postgresql+psycopg://" + url.removeprefix(scheme)
    return url


def ignore_case(text: str | None) -> str | None:
    return None if text is None else text.lower()


def sqlite_engine(path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    sqlite = create_engine(
        f"sqlite:///{path}",
        connect_args={"autocommit": False, "timeout": 10},
        pool_size=1,
        max_overflow=0,
    )

    @event.listens_for(sqlite, "connect")
    def on_connect(connection, _record):
        connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)
        connection.create_function("lower", 1, ignore_case, deterministic=True)

    return sqlite


if test_database := os.environ.get("ACCOUNTABLE_DATABASE"):
    engine = sqlite_engine(Path(test_database))
elif url := os.environ.get("DATABASE_URL"):
    engine = create_engine(postgres_url(url), pool_size=5, max_overflow=0, pool_pre_ping=True)
else:
    raise RuntimeError("Accountable needs DATABASE_URL, the address of its database on Supabase. See docs/STATUS.md.")


def migrate(db: Connection) -> None:
    """Brings the tables up to date, inside the caller's transaction."""
    config = Config()
    config.set_main_option("script_location", str(Path(__file__).parent / "migrations"))
    config.attributes["connection"] = db
    command.upgrade(config, "head")


class UtcDateTime(TypeDecorator):
    """A time, stored in UTC. SQLite doesn't keep time zones, so they're put back on reading."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        return value and value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value, dialect):
        return value and value.replace(tzinfo=UTC)
