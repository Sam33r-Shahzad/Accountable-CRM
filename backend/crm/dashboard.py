"""Every dashboard figure."""

from datetime import date

from fastapi import APIRouter
from sqlalchemy import Connection, select

from backend.crm.activities import timeline
from backend.crm.deals import CLOSED, STAGES
from backend.crm.tables import activities, contacts, deals
from backend.database import engine

router = APIRouter(prefix="/api/dashboard")

OPEN_STAGES = [stage for stage in STAGES if stage not in CLOSED]


def last_12_months(today: date) -> list[str]:
    """This month and the 11 before it, oldest first, such as "2026-12"."""
    this_month = today.year * 12 + today.month - 1
    return [f"{month // 12}-{month % 12 + 1:02}" for month in range(this_month - 11, this_month + 1)]


def value(rows) -> int:
    return sum(row.value_cents for row in rows)


def expected(rows) -> int:
    """Value times probability, in cents, rounded only once everything is added up."""
    return (sum(row.value_cents * row.probability for row in rows) + 50) // 100


def sales_figures(db: Connection, today: date) -> dict:
    rows = db.execute(select(deals)).all()
    months = last_12_months(today)
    month_of = {row.id: f"{row.closed_date:%Y-%m}" for row in rows if row.closed_date}

    open_deals = [row for row in rows if row.stage in OPEN_STAGES]
    recently_closed = [row for row in rows if month_of.get(row.id) in months]
    won = [row for row in recently_closed if row.stage == "Won"]

    # A deal counts at its furthest stage and every one before it. Lost deals got as far as their last open stage.
    reached = OPEN_STAGES + ["Won"]
    furthest = {
        row.id: reached.index("Won" if row.stage == "Won" else row.last_open_stage)
        for row in open_deals + recently_closed
    }

    return {
        "months": [
            {
                "month": month,
                "revenue_cents": value(row for row in won if month_of[row.id] == month),
                "deals_won": sum(month_of[row.id] == month for row in won),
            }
            for month in months
        ],
        "open_value_cents": value(open_deals),
        "open_expected_cents": expected(open_deals),
        "stages": [
            {
                "stage": stage,
                "value_cents": value(row for row in open_deals if row.stage == stage),
                "expected_cents": expected(row for row in open_deals if row.stage == stage),
            }
            for stage in OPEN_STAGES
        ],
        "funnel": [
            {"stage": stage, "value_cents": value(row for row in rows if furthest.get(row.id, -1) >= place)}
            for place, stage in enumerate(reached)
        ],
    }


def follow_ups(db: Connection) -> list[dict]:
    """Every follow-up not yet done, oldest date first."""
    query = (
        select(activities, contacts.c.name.label("contact_name"), deals.c.name.label("deal_name"))
        .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
        .outerjoin(deals, activities.c.deal_id == deals.c.id)
        .where(activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
    return [dict(row) for row in db.execute(query).mappings()]


@router.get("")
def get_dashboard():
    with engine.begin() as db:
        return sales_figures(db, date.today()) | {
            "follow_ups": follow_ups(db),
            "recent_activity": timeline(db, limit=10),
        }
