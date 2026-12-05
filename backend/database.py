"""The database connection."""

import os
import sqlite3
from datetime import UTC
from pathlib import Path

from sqlalchemy import DateTime, MetaData, TypeDecorator, create_engine, event

PATH = Path(os.environ.get("ACCOUNTABLE_DATABASE") or Path(__file__).parent.parent / "data" / "accountable.db")
PATH.parent.mkdir(parents=True, exist_ok=True)

metadata = MetaData()

# autocommit=False puts everything in a transaction, including creating tables.
# One connection means requests take turns, so two changes can't block each other.
engine = create_engine(
    f"sqlite:///{PATH}",
    connect_args={"autocommit": False, "timeout": 10},
    pool_size=1,
    max_overflow=0,
)


@event.listens_for(engine, "connect")
def enforce_foreign_keys(connection, _record):
    connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)


class UtcDateTime(TypeDecorator):
    """A time, stored in UTC. SQLite doesn't keep time zones, so they're put back on reading."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        return value and value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value, dialect):
        return value and value.replace(tzinfo=UTC)
