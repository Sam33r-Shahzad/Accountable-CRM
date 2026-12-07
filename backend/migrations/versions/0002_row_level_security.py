"""Turns on row level security for every table, on Postgres.

Supabase's own API exposes the `public` schema to anyone with the publishable key, which the page carries.
Row level security with no policies refuses that API everything. The backend connects as the tables'
owner, which row level security doesn't apply to, so it still sees every row. SQLite has no such API.

Revision ID: 0002
"""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

TABLES = ("users", "organizations", "contacts", "deals", "activities", "stage_changes", "alembic_version")


def upgrade() -> None:
    if op.get_bind().dialect.name != "postgresql":
        return
    for table in TABLES:
        op.execute(sa.text(f'ALTER TABLE "{table}" ENABLE ROW LEVEL SECURITY'))


def downgrade() -> None:
    if op.get_bind().dialect.name != "postgresql":
        return
    for table in TABLES:
        op.execute(sa.text(f'ALTER TABLE "{table}" DISABLE ROW LEVEL SECURITY'))
