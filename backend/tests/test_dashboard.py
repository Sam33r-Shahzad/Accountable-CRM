"""Every dashboard figure, against a small set of data worked out by hand."""

from datetime import date, timedelta

import pytest

from backend.crm.dashboard import last_12_months, sales_figures
from backend.crm.tables import deals
from backend.database import engine

TODAY = date(2026, 3, 15)  # so the last 12 months are April 2025 to March 2026

# Stage, value in dollars, probability, closed date, last open stage.
DEALS = [
    ("New", 1_000, 10, None, "New"),
    ("Proposal", 2_000, 50, None, "Proposal"),
    ("Proposal", 400, 33, None, "Proposal"),
    ("Negotiation", 4_000, 75, None, "Negotiation"),
    ("Won", 10_000, 100, date(2026, 3, 1), "Negotiation"),
    ("Won", 20_000, 100, date(2026, 3, 15), "New"),
    ("Won", 40_000, 100, date(2025, 4, 1), "Negotiation"),  # the first day that counts
    ("Won", 80_000, 100, date(2025, 3, 31), "Negotiation"),  # a day too early
    ("Lost", 100, 0, date(2026, 2, 28), "New"),
    ("Lost", 200, 0, date(2025, 4, 1), "Proposal"),
    ("Lost", 800_000, 0, date(2025, 3, 31), "Negotiation"),  # a day too early
]


@pytest.fixture
def figures(api):
    with engine.begin() as db:
        for stage, dollars, probability, closed_date, last_open_stage in DEALS:
            db.execute(
                deals.insert().values(
                    name="Deal",
                    stage=stage,
                    value_cents=dollars * 100,
                    probability=probability,
                    expected_close_date=date(2026, 1, 1),
                    closed_date=closed_date,
                    last_open_stage=last_open_stage,
                    position=0,
                )
            )
        return sales_figures(db, TODAY)


def test_months(figures):
    months = {row["month"]: (row["revenue_cents"], row["deals_won"]) for row in figures["months"]}
    assert list(months) == last_12_months(TODAY)
    assert {month: row for month, row in months.items() if row != (0, 0)} == {
        "2025-04": (4_000_000, 1),
        "2026-03": (3_000_000, 2),
    }


def test_which_months_count():
    assert last_12_months(TODAY)[0] == "2025-04"
    assert last_12_months(TODAY)[-1] == "2026-03"
    assert last_12_months(date(2026, 12, 31)) == [f"2026-{month:02}" for month in range(1, 13)]
    assert last_12_months(date(2026, 1, 1))[0] == "2025-02"


def test_open_pipeline(figures):
    assert figures["open_value_cents"] == 740_000
    # 100 + 1,000 + 132 + 3,000 dollars
    assert figures["open_expected_cents"] == 423_200
    assert [tuple(row.values()) for row in figures["stages"]] == [
        ("New", 100_000, 10_000),
        ("Qualified", 0, 0),
        ("Proposal", 240_000, 113_200),
        ("Negotiation", 400_000, 300_000),
    ]


def test_funnel(figures):
    won = 70_000
    assert [(row["stage"], row["value_cents"] // 100) for row in figures["funnel"]] == [
        ("New", won + 4_000 + 2_400 + 1_000 + 200 + 100),
        ("Qualified", won + 4_000 + 2_400 + 200),
        ("Proposal", won + 4_000 + 2_400 + 200),
        ("Negotiation", won + 4_000),
        ("Won", won),
    ]


def test_expected_revenue_is_rounded_only_once(api, add):
    for _ in range(4):
        add("deals", value_cents=4, probability=10)  # 0.4 cents each
    assert api.get("/api/dashboard").json()["open_expected_cents"] == 2


def test_follow_ups(api, add):
    contact, deal = add("contacts"), add("deals")
    today = date.today()
    add("activities", deal_id=deal["id"], description="Later", follow_up_date=str(today + timedelta(days=9)))
    add("activities", contact_id=contact["id"], description="Late", follow_up_date=str(today - timedelta(days=9)))
    done = add("activities", deal_id=deal["id"], description="Done", follow_up_date=str(today))
    add("activities", deal_id=deal["id"], description="No follow-up")
    api.patch(f"/api/activities/{done['id']}", json={"done": True})
    listed = api.get("/api/dashboard").json()["follow_ups"]
    assert [(row["description"], row["contact_name"] or row["deal_name"]) for row in listed] == [
        ("Late", "Ana"),
        ("Later", "Desks"),
    ]


def test_recent_activity_is_the_latest_10(api, add):
    deal = add("deals")
    for day in range(1, 13):
        add("activities", deal_id=deal["id"], description=str(day), happened_at=f"2026-01-{day:02}T09:00:00Z")
    api.patch(f"/api/deals/{deal['id']}", json={"stage": "Won"})
    recent = api.get("/api/dashboard").json()["recent_activity"]
    assert [row["description"] for row in recent] == ["Moved from New to Won"] + [str(day) for day in range(12, 3, -1)]


def test_winning_a_deal_changes_the_figures(api, add):
    deal = add("deals", value_cents=500_000)
    api.post(f"/api/deals/{deal['id']}/move", json={"stage": "Won", "place": 0})
    figures = api.get("/api/dashboard").json()
    assert figures["months"][-1] | {"month": ""} == {"month": "", "revenue_cents": 500_000, "deals_won": 1}
    assert figures["open_value_cents"] == 0
