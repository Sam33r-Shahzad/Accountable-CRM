"""The CRM's tables, and the text they accept."""

from typing import Annotated

from pydantic import StringConstraints
from sqlalchemy import Boolean, CheckConstraint, Column, Date, ForeignKey, Integer, String, Table

from backend.database import UtcDateTime, metadata

Text = Annotated[str, StringConstraints(strip_whitespace=True)]
RequiredText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


def link(name: str, target: str, ondelete: str, **options) -> Column:
    return Column(name, ForeignKey(f"{target}.id", ondelete=ondelete), index=True, **options)


def text(name: str) -> Column:
    return Column(name, String, nullable=False, default="")


def person(name: str) -> Column:
    """Who did something, from `users` in backend/auth.py. Empty for the sample data, which nobody added."""
    return Column(name, ForeignKey("users.id", ondelete="SET NULL"))


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    text("name"),
    text("website"),
    text("industry"),
    text("notes"),
    person("created_by"),
    person("updated_by"),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    text("name"),
    text("email"),
    text("phone"),
    text("job_title"),
    link("organization_id", "organizations", "SET NULL"),
    Column("status", String, nullable=False),
    person("created_by"),
    person("updated_by"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    text("name"),
    link("organization_id", "organizations", "SET NULL"),
    link("contact_id", "contacts", "SET NULL"),
    Column("stage", String, nullable=False),
    Column("value_cents", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("expected_close_date", Date, nullable=False),
    Column("closed_date", Date),  # only for a won or lost deal
    Column("last_open_stage", String, nullable=False),
    Column("position", Integer, nullable=False),  # the deal's place in its column
    person("created_by"),
    person("updated_by"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    link("contact_id", "contacts", "CASCADE"),
    link("deal_id", "deals", "CASCADE"),
    text("description"),
    Column("happened_at", UtcDateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    person("created_by"),
    person("updated_by"),
    CheckConstraint("(contact_id IS NULL) != (deal_id IS NULL)", name="one_contact_or_deal"),
)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    link("deal_id", "deals", "CASCADE", nullable=False),
    Column("from_stage", String, nullable=False),
    Column("to_stage", String, nullable=False),
    Column("changed_at", UtcDateTime, nullable=False),
    person("changed_by"),
)
