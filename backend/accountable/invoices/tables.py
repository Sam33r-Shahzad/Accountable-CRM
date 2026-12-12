"""The invoices area's tables: invoices, their lines and the payments against them."""

from sqlalchemy import BigInteger, Column, Date, DateTime, ForeignKey, Index, Integer, Table, Text

from accountable import who
from accountable.company.documents import Numbered
from accountable.crm.tables import deals, organizations
from accountable.db import TABLE_OPTIONS, metadata, utc_now
from accountable.holds import Hold
from accountable.products.tables import products
from accountable.quotes.tables import quotes
from accountable.users import users

DRAFT, ISSUED, VOID = "draft", "issued", "void"

invoices = Table(
    "invoices",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", ForeignKey(deals.c.id), nullable=False, index=True),
    Column("organization_id", ForeignKey(organizations.c.id), index=True),
    Column("status", Text, nullable=False, default=DRAFT),
    Column("quote_id", ForeignKey(quotes.c.id), index=True, unique=True),
    Column("number", Text),
    Column("issue_order", Integer),
    Column("bill_to", Text),
    Column("issue_date", Date),
    Column("due_date", Date, index=True),
    Column("company_name", Text),
    Column("company_address", Text),
    Column("company_email", Text),
    Column("company_phone", Text),
    Column("tax_label", Text),
    Column("tax_rate", Integer),
    Column("subtotal_cents", BigInteger),
    Column("tax_cents", BigInteger),
    Column("total_cents", BigInteger),
    Column("issued_by", ForeignKey(users.c.id), index=True),
    Column("voided_by", ForeignKey(users.c.id), index=True),
    Column("voided_at", DateTime),
    *who.columns(),
    Index("ix_invoices_number", "number", unique=True),
    **TABLE_OPTIONS,
)

invoice_lines = Table(
    "invoice_lines",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("invoice_id", ForeignKey(invoices.c.id, ondelete="CASCADE"), nullable=False, index=True),
    Column("position", Integer, nullable=False),
    Column("product_id", ForeignKey(products.c.id), nullable=False, index=True),
    Column("name", Text, nullable=False),
    Column("description", Text),
    Column("quantity", Integer, nullable=False),
    Column("unit_price_cents", BigInteger, nullable=False),
    Column("created_at", DateTime, nullable=False, default=utc_now),
    **TABLE_OPTIONS,
)

payments = Table(
    "payments",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("invoice_id", ForeignKey(invoices.c.id), nullable=False, index=True),
    Column("paid_on", Date, nullable=False, index=True),
    Column("amount_cents", BigInteger, nullable=False),
    Column("method", Text, nullable=False),
    Column("reference", Text),
    Column("created_at", DateTime, nullable=False, default=utc_now),
    Column("created_by", ForeignKey(users.c.id), index=True),
    **TABLE_OPTIONS,
)

RECORDS = (invoices, payments)

HOLDS = (Hold(invoices.c.deal_id, "invoice"), Hold(invoices.c.organization_id, "invoice"))
NUMBERED = (Numbered("invoice", invoices.c.number),)
