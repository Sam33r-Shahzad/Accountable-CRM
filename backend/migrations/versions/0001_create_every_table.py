"""Creates every table, as they were when Accountable moved to Supabase.

Revision ID: 0001
"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def text(name: str) -> sa.Column:
    return sa.Column(name, sa.String(), nullable=False)


def person(name: str) -> list:
    return [sa.Column(name, sa.String()), sa.ForeignKeyConstraint([name], ["users.id"], ondelete="SET NULL")]


def link(name: str, target: str, ondelete: str, nullable: bool = True) -> list:
    return [
        sa.Column(name, sa.Integer(), nullable=nullable),
        sa.ForeignKeyConstraint([name], [f"{target}.id"], ondelete=ondelete),
    ]


def upgrade() -> None:
    op.create_table("users", sa.Column("id", sa.String(), primary_key=True), text("name"), text("email"))
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer(), primary_key=True),
        text("name"),
        text("website"),
        text("industry"),
        text("notes"),
        *person("created_by"),
        *person("updated_by"),
    )
    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer(), primary_key=True),
        text("name"),
        text("email"),
        text("phone"),
        text("job_title"),
        *link("organization_id", "organizations", "SET NULL"),
        text("status"),
        *person("created_by"),
        *person("updated_by"),
    )
    op.create_table(
        "deals",
        sa.Column("id", sa.Integer(), primary_key=True),
        text("name"),
        *link("organization_id", "organizations", "SET NULL"),
        *link("contact_id", "contacts", "SET NULL"),
        text("stage"),
        sa.Column("value_cents", sa.Integer(), nullable=False),
        sa.Column("probability", sa.Integer(), nullable=False),
        sa.Column("expected_close_date", sa.Date(), nullable=False),
        sa.Column("closed_date", sa.Date()),
        text("last_open_stage"),
        sa.Column("position", sa.Integer(), nullable=False),
        *person("created_by"),
        *person("updated_by"),
    )
    op.create_table(
        "activities",
        sa.Column("id", sa.Integer(), primary_key=True),
        text("type"),
        *link("contact_id", "contacts", "CASCADE"),
        *link("deal_id", "deals", "CASCADE"),
        text("description"),
        sa.Column("happened_at", sa.DateTime(), nullable=False),
        sa.Column("follow_up_date", sa.Date()),
        sa.Column("done", sa.Boolean(), nullable=False),
        *person("created_by"),
        *person("updated_by"),
        sa.CheckConstraint("(contact_id IS NULL) != (deal_id IS NULL)", name="one_contact_or_deal"),
    )
    op.create_table(
        "stage_changes",
        sa.Column("id", sa.Integer(), primary_key=True),
        *link("deal_id", "deals", "CASCADE", nullable=False),
        text("from_stage"),
        text("to_stage"),
        sa.Column("changed_at", sa.DateTime(), nullable=False),
        *person("changed_by"),
    )
    for table, column in [
        ("contacts", "organization_id"),
        ("deals", "organization_id"),
        ("deals", "contact_id"),
        ("activities", "contact_id"),
        ("activities", "deal_id"),
        ("stage_changes", "deal_id"),
    ]:
        op.create_index(f"ix_{table}_{column}", table, [column])


def downgrade() -> None:
    for table in ("stage_changes", "activities", "deals", "contacts", "organizations", "users"):
        op.drop_table(table)
