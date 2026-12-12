from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Table,
    Text,
    column,
)

from accountable import who
from accountable.company.documents import Numbered
from accountable.crm.tables import deals
from accountable.db import TABLE_OPTIONS, metadata, utc_now
from accountable.holds import Hold
from accountable.products.tables import products

STATUSES = ("draft", "sent", "accepted", "declined")

_accepted = column("status") == "accepted"

quotes = Table(
    "quotes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("number", Text, nullable=False),
    Column("deal_id", ForeignKey(deals.c.id), nullable=False, index=True),
    Column("status", Text, nullable=False, default="draft"),
    Column("quote_date", Date, nullable=False),
    Column("valid_until", Date, nullable=False),
    Column("subtotal_cents", BigInteger, nullable=False),
    Column("company_name", Text),
    Column("company_address", Text),
    Column("company_email", Text),
    Column("company_phone", Text),
    Column("tax_label", Text),
    Column("tax_rate", Integer),
    Column("prepared_for_organization", Text),
    Column("prepared_for_contact", Text),
    Column("prepared_for_email", Text),
    Column("sent_on", Date),
    Column("decided_on", Date),
    *who.columns(),
    CheckConstraint(column("status").in_(STATUSES), name="status"),
    Index(
        "ix_quotes_one_accepted_per_deal", "deal_id", unique=True, sqlite_where=_accepted, postgresql_where=_accepted
    ),
    **TABLE_OPTIONS,
)

quote_lines = Table(
    "quote_lines",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("quote_id", ForeignKey(quotes.c.id, ondelete="CASCADE"), nullable=False, index=True),
    Column("position", Integer, nullable=False),
    Column("product_id", ForeignKey(products.c.id), nullable=False, index=True),
    Column("name", Text, nullable=False),
    Column("description", Text),
    Column("quantity", Integer, nullable=False),
    Column("unit_price_cents", BigInteger, nullable=False),
    Column("created_at", DateTime, nullable=False, default=utc_now),
    Column("updated_at", DateTime, nullable=False, default=utc_now, onupdate=utc_now),
    Index("ix_quote_lines_quote_id_position", "quote_id", "position"),
    **TABLE_OPTIONS,
)

RECORDS = (quotes,)

HOLDS = (Hold(quotes.c.deal_id, "quote"),)
NUMBERED = (Numbered("quote", quotes.c.number),)
