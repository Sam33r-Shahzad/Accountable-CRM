from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    LargeBinary,
    Table,
    Text,
    column,
)

from accountable.db import TABLE_OPTIONS, metadata, utc_now
from accountable.users import users

company_settings = Table(
    "company_settings",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("company_name", Text),
    Column("address", Text),
    Column("email", Text),
    Column("phone", Text),
    Column("tax_label", Text, server_default="Sales tax"),
    Column("tax_rate", Integer, nullable=False, server_default="0"),
    Column("payment_terms_days", Integer, nullable=False, server_default="30"),
    Column("quote_prefix", Text, nullable=False, server_default="QT-"),
    Column("invoice_prefix", Text, nullable=False, server_default="INV-"),
    Column("invoice_design", Text, nullable=False, server_default="classic"),
    Column("accent_color", Text, nullable=False, server_default="#073B4C"),
    Column("opening_balance_cents", BigInteger),
    Column("opening_balance_on", Date),
    Column("created_at", DateTime, nullable=False, default=utc_now),
    Column("updated_at", DateTime, nullable=False, default=utc_now),
    Column("updated_by", ForeignKey(users.c.id), index=True),
    CheckConstraint(column("id") == 1, name="one_row"),
    CheckConstraint(
        column("opening_balance_cents").is_(None) == column("opening_balance_on").is_(None),
        name="opening_balance_together",
    ),
    **TABLE_OPTIONS,
)

number_counters = Table(
    "number_counters",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("kind", Text, nullable=False),
    Column("last_number", Integer, nullable=False),
    Column("created_at", DateTime, nullable=False, default=utc_now),
    Column("updated_at", DateTime, nullable=False, default=utc_now, onupdate=utc_now),
    Index("ix_number_counters_kind", "kind", unique=True),
    **TABLE_OPTIONS,
)

company_logo = Table(
    "company_logo",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("image", LargeBinary, nullable=False),
    Column("media_type", Text, nullable=False),
    Column("width", Integer, nullable=False),
    Column("height", Integer, nullable=False),
    Column("created_at", DateTime, nullable=False, default=utc_now),
    Column("updated_at", DateTime, nullable=False, default=utc_now, onupdate=utc_now),
    CheckConstraint(column("id") == 1, name="one_row"),
    **TABLE_OPTIONS,
)
