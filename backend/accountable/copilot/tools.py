"""Every tool the Copilot has, and whether it reads, asks to confirm or is blocked (I10).

This is the one place that decides a tool's kind. The router looks the kind up here for
every call and every decision, whatever the model or the browser says. A read or a
confirm tool is one of the app's own routes, which `run.py` calls as the signed-in person
(I9). A blocked tool has no route: it gives its refusal, and the routes it stands for are
named only so a test can check that every write route the app has is decided.
"""

from collections.abc import Mapping
from dataclasses import dataclass, field
from typing import Any, Literal

Kind = Literal["read", "confirm", "blocked"]


@dataclass(frozen=True)
class Tool:
    name: str
    """The name the model calls it by."""
    label: str
    """Its plain name in the sidebar, such as "Read deals" (I13)."""
    kind: Kind
    description: str
    """What the model is told it does."""
    method: str = "GET"
    path: str = ""
    """The route it calls, such as /api/deals/{deal_id}. Blocked tools have none."""
    lists: bool = False
    """Whether its route gives a list, which is narrowed by text and cut to 25 rows (I11)."""
    sends: tuple[str, ...] | None = None
    """For a confirm tool, the only fields of the route's body the model may send, or None for all of them."""
    fixed: Mapping[str, Any] = field(default_factory=dict)
    """Fields the tool always sends, whatever the model asks for."""
    refusal: str = ""
    """For a blocked tool, what the person is told, with where in the app they can do it."""
    covers: tuple[tuple[str, str], ...] = ()
    """For a blocked tool, the write routes it stands for."""


def _read(name: str, label: str, path: str, description: str, *, lists: bool = False) -> Tool:
    return Tool(name, label, "read", description, "GET", path, lists=lists)


def _confirm(
    name: str,
    label: str,
    method: str,
    path: str,
    description: str,
    *,
    sends: tuple[str, ...] | None = None,
    fixed: Mapping[str, Any] | None = None,
) -> Tool:
    return Tool(name, label, "confirm", description, method, path, sends=sends, fixed=fixed or {})


def _blocked(name: str, label: str, description: str, refusal: str, *covers: tuple[str, str]) -> Tool:
    return Tool(name, label, "blocked", description, refusal=refusal, covers=covers)


READS = [
    _read(
        "search", "Search records", "/api/search", "Find organizations, contacts, deals and active products by name."
    ),
    _read("read_meta", "Read stages and statuses", "/api/meta", "The deal stages with their usual probabilities."),
    _read("list_organizations", "Read organizations", "/api/organizations", "Organizations.", lists=True),
    _read(
        "read_organization",
        "Read an organization",
        "/api/organizations/{organization_id}",
        "One organization with its contacts and deals.",
    ),
    _read(
        "read_organization_timeline",
        "Read an organization's timeline",
        "/api/organizations/{organization_id}/timeline",
        "Activities and stage changes for an organization, newest first.",
    ),
    _read("list_contacts", "Read contacts", "/api/contacts", "Contacts.", lists=True),
    _read("read_contact", "Read a contact", "/api/contacts/{contact_id}", "One contact with their deals."),
    _read(
        "read_contact_timeline",
        "Read a contact's timeline",
        "/api/contacts/{contact_id}/timeline",
        "Activities for a contact, newest first.",
    ),
    _read(
        "list_deals", "Read deals", "/api/deals", "Deals, with stage, value, probability and close date.", lists=True
    ),
    _read("read_deal", "Read a deal", "/api/deals/{deal_id}", "One deal."),
    _read(
        "read_deal_timeline",
        "Read a deal's timeline",
        "/api/deals/{deal_id}/timeline",
        "Activities and stage changes for a deal, newest first.",
    ),
    _read("read_activity", "Read an activity", "/api/activities/{activity_id}", "One note, call or email."),
    _read(
        "read_dashboard",
        "Read the dashboard",
        "/api/dashboard",
        "The sales figures: pipeline, revenue by month, deals won, the funnel and follow-ups.",
    ),
    _read("list_products", "Read products", "/api/products", "The price list, archived products included.", lists=True),
    _read("read_product", "Read a product", "/api/products/{product_id}", "One product."),
    _read("list_quotes", "Read quotes", "/api/quotes", "Quotes, with their status and totals.", lists=True),
    _read("read_quote", "Read a quote", "/api/quotes/{quote_id}", "One quote with its lines."),
    _read("list_invoices", "Read invoices", "/api/invoices", "Invoices, with what each shows as and owes.", lists=True),
    _read("read_invoice", "Read an invoice", "/api/invoices/{invoice_id}", "One invoice with its lines and payments."),
    _read(
        "read_invoices_money",
        "Read what customers owe",
        "/api/invoices/money",
        "What customers owe in total, how late it is and payments by month.",
    ),
    _read("list_bills", "Read bills", "/api/bills", "Bills from suppliers, paid and unpaid.", lists=True),
    _read("read_bill", "Read a bill", "/api/bills/{bill_id}", "One bill."),
    _read(
        "read_bills_money",
        "Read what we owe",
        "/api/bills/dashboard",
        "What the business owes, what's overdue, bills due in 30 days and spending by category by month.",
    ),
    _read(
        "read_cash_flow",
        "Read the cash flow",
        "/api/cash-flow",
        "Money in and out by month, the cash balance, and the forecast for the next three months.",
    ),
    _read(
        "read_cash_flow_month",
        "Read a month's expected money",
        "/api/cash-flow/expected",
        "The invoices, bills and likely deals expected in a month, given as YYYY-MM.",
    ),
    _read("read_balances", "Read account balances", "/api/books/balances", "Every account's balance on a day."),
    _read("read_account_months", "Read accounts by month", "/api/books/months", "Each account's totals by month."),
    _read("read_entries", "Read journal entries", "/api/books/entries", "Journal entries, filtered and searched."),
    _read("read_ledger", "Read an account's ledger", "/api/books/accounts/{key}/ledger", "One account's lines."),
    _read(
        "read_profit_and_loss",
        "Read profit and loss",
        "/api/books/profit-and-loss",
        "Revenue, expenses by category and profit for a month, quarter or year, and the last 12 months.",
    ),
    _read(
        "read_profit_and_loss_entries",
        "Read the entries behind a figure",
        "/api/books/profit-and-loss/entries",
        "The journal entries behind a Profit and loss figure.",
    ),
    _read(
        "read_aged_customers",
        "Read what customers owe by age",
        "/api/aged-balances/customers",
        "What each customer owes on a day, split by how many days past due.",
    ),
    _read(
        "read_aged_suppliers",
        "Read what we owe by age",
        "/api/aged-balances/suppliers",
        "What the business owes each supplier on a day, split by how many days past due.",
    ),
    _read("read_company_settings", "Read company settings", "/api/settings", "The company's details, tax and terms."),
]

CONFIRMS = [
    _confirm(
        "move_deal_stage",
        "Move deal stage",
        "PATCH",
        "/api/deals/{deal_id}",
        "Move a deal to another stage, which sets its usual probability and, on Won or Lost, its close date.",
        sends=("stage",),
    ),
    _confirm("add_organization", "Add organization", "POST", "/api/organizations", "Add an organization."),
    _confirm(
        "edit_organization",
        "Edit organization",
        "PATCH",
        "/api/organizations/{organization_id}",
        "Change an organization's fields. Send only the fields that change.",
    ),
    _confirm("add_contact", "Add contact", "POST", "/api/contacts", "Add a contact at an organization."),
    _confirm(
        "edit_contact",
        "Edit contact",
        "PATCH",
        "/api/contacts/{contact_id}",
        "Change a contact's fields. Send only the fields that change.",
    ),
    _confirm("add_deal", "Add deal", "POST", "/api/deals", "Add a deal for an organization and its main contact."),
    _confirm(
        "edit_deal",
        "Edit deal",
        "PATCH",
        "/api/deals/{deal_id}",
        "Change a deal's fields. Send only the fields that change.",
    ),
    _confirm(
        "add_activity",
        "Add activity",
        "POST",
        "/api/activities",
        "Add a note, call or email to a contact or a deal, with an optional follow-up date.",
    ),
    _confirm(
        "edit_activity",
        "Edit activity",
        "PATCH",
        "/api/activities/{activity_id}",
        "Change an activity's fields. Send only the fields that change.",
    ),
    _confirm(
        "mark_follow_up_done",
        "Mark follow-up done",
        "PATCH",
        "/api/activities/{activity_id}",
        "Tick an activity's follow-up as done.",
        sends=(),
        fixed={"follow_up_done": True},
    ),
]

BLOCKED = [
    _blocked(
        "mark_bill_paid",
        "Mark bill paid",
        "Mark a bill paid or unpaid.",
        "The Copilot isn't allowed to mark bills paid or unpaid. You can do it on the bill's page or in the Bills table.",
        ("PATCH", "/api/bills/{bill_id}"),
    ),
    _blocked(
        "change_bill",
        "Change a bill",
        "Add, edit or delete a bill.",
        "The Copilot isn't allowed to add, change or delete bills. You can do it in the Bills section.",
        ("POST", "/api/bills"),
        ("PATCH", "/api/bills/{bill_id}"),
        ("DELETE", "/api/bills/{bill_id}"),
    ),
    _blocked(
        "record_payment",
        "Record payment",
        "Record or delete a payment against an invoice.",
        "The Copilot isn't allowed to record or delete payments. You can do it on the invoice's page.",
        ("POST", "/api/invoices/{invoice_id}/payments"),
        ("DELETE", "/api/invoices/{invoice_id}/payments/{payment_id}"),
    ),
    _blocked(
        "change_invoice",
        "Change an invoice",
        "Start, save, issue, void or delete an invoice.",
        "The Copilot isn't allowed to start, change, issue, void or delete invoices. "
        "You can do it in the Invoices section.",
        ("POST", "/api/invoices"),
        ("POST", "/api/invoices/from-quote/{quote_id}"),
        ("PATCH", "/api/invoices/{invoice_id}"),
        ("DELETE", "/api/invoices/{invoice_id}"),
        ("POST", "/api/invoices/{invoice_id}/issue"),
        ("POST", "/api/invoices/{invoice_id}/void"),
    ),
    _blocked(
        "change_quote",
        "Change a quote",
        "Add, save, send, accept, decline or copy a quote.",
        "The Copilot isn't allowed to add, change, send, accept, decline or copy quotes. "
        "You can do it in the Quotes section.",
        ("POST", "/api/quotes"),
        ("PATCH", "/api/quotes/{quote_id}"),
        ("POST", "/api/quotes/{quote_id}/send"),
        ("POST", "/api/quotes/{quote_id}/accept"),
        ("POST", "/api/quotes/{quote_id}/decline"),
        ("POST", "/api/quotes/{quote_id}/copy"),
    ),
    _blocked(
        "change_product",
        "Change a product",
        "Add, edit, archive or restore a product.",
        "The Copilot isn't allowed to change the price list. You can do it in the Products section.",
        ("POST", "/api/products"),
        ("PATCH", "/api/products/{product_id}"),
    ),
    _blocked(
        "change_settings",
        "Change company settings",
        "Change the company settings.",
        "The Copilot isn't allowed to change the company settings. You can do it on the Company settings page.",
        ("PATCH", "/api/settings"),
    ),
    _blocked(
        "delete_record",
        "Delete a record",
        "Delete an organization, a contact, a deal or an activity.",
        "The Copilot isn't allowed to delete anything. You can delete a record from its own page.",
        ("DELETE", "/api/organizations/{organization_id}"),
        ("DELETE", "/api/contacts/{contact_id}"),
        ("DELETE", "/api/deals/{deal_id}"),
        ("DELETE", "/api/activities/{activity_id}"),
    ),
]

TOOLS: dict[str, Tool] = {tool.name: tool for tool in [*READS, *CONFIRMS, *BLOCKED]}

NEVER_OFFERED = {
    (
        "POST",
        "/api/deals/{deal_id}/move",
    ): "move_deal_stage edits the stage instead, so the deal lands at the top (I18)",
    ("POST", "/api/copilot/chat"): "the Copilot's own route",
}
"""Write routes the Copilot has no tool for, each with why."""

UNKNOWN = "The Copilot has no tool called that."


def find(name: str) -> Tool | None:
    return TOOLS.get(name)
