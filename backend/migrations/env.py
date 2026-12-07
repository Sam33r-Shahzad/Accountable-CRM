"""Runs the migrations, on the connection `backend.database.migrate` passes in, or on a new one for the alembic command."""

from alembic import context

from backend import auth  # noqa: F401  (fills in the metadata)
from backend.crm import tables  # noqa: F401
from backend.database import engine, metadata


def run(db) -> None:
    # Batch mode lets SQLite, which can't alter most things in place, take the same migrations as Postgres.
    context.configure(connection=db, target_metadata=metadata, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


if (given := context.config.attributes.get("connection")) is not None:
    run(given)
else:
    with engine.begin() as db:
        run(db)
