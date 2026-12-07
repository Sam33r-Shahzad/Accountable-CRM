"""The first start and the reset, each on a real database file."""

import time
from datetime import date, datetime

import pytest
from sqlalchemy import MetaData, func, inspect, select

from backend.crm import sample_data
from backend.crm.tables import activities, contacts, deals, organizations, stage_changes
from backend.database import engine, metadata


def count(table, *where):
    with engine.begin() as db:
        return db.scalar(select(func.count()).select_from(table).where(*where))


@pytest.fixture
def new_database():
    """No tables at all, including the one where migrations note how far they've got."""
    everything = MetaData()
    everything.reflect(engine)
    everything.drop_all(engine)


def test_the_first_start_adds_sample_data_for_every_screen(new_database):
    sample_data.prepare_database()
    assert (count(organizations), count(contacts), count(deals)) == (25, 60, 80)
    for status in ("lead", "qualified", "customer"):
        assert count(contacts, contacts.c.status == status) >= 5
    for stage in ("New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"):
        assert count(deals, deals.c.stage == stage) >= 5
    today = date.today()
    assert count(deals, deals.c.closed_date > today) == 0
    assert count(deals, deals.c.closed_date.is_(None), deals.c.expected_close_date < today) >= 3
    assert count(activities, activities.c.follow_up_date < today) == 3
    assert count(activities, activities.c.follow_up_date > today) >= 3
    now = datetime.now().astimezone()
    assert (
        count(activities, activities.c.happened_at > now) == count(stage_changes, stage_changes.c.changed_at > now) == 0
    )


@pytest.mark.parametrize("today", [date(2026, 1, 1), date(2026, 3, 31), date(2028, 2, 29), date(2026, 12, 4)])
def test_every_month_has_deals_won_whatever_day_it_starts(new_database, monkeypatch, today):
    class Today(date):
        @classmethod
        def today(cls):
            return cls(today.year, today.month, today.day)

    monkeypatch.setattr(sample_data, "date", Today)
    sample_data.prepare_database()
    with engine.begin() as db:
        from backend.crm.dashboard import sales_figures

        won = [month["deals_won"] for month in sales_figures(db, today)["months"]]
    assert won == [count for count, _ in sample_data.WON]


def test_nobody_added_the_sample_data(new_database):
    sample_data.prepare_database()
    for table in (organizations, contacts, deals, activities):
        assert count(table, table.c.created_by.is_not(None)) == count(table, table.c.updated_by.is_not(None)) == 0
    assert count(stage_changes, stage_changes.c.changed_by.is_not(None)) == 0


def test_sample_data_doesnt_return_after_everything_is_deleted(new_database):
    sample_data.prepare_database()
    with engine.begin() as db:
        for table in reversed(metadata.sorted_tables):
            db.execute(table.delete())
    sample_data.prepare_database()
    assert count(deals) == 0


def test_a_failed_first_start_leaves_nothing_half_made(new_database, monkeypatch):
    def fail(_db):
        raise RuntimeError

    with monkeypatch.context() as patch:
        patch.setattr(sample_data, "add_sample_data", fail)
        with pytest.raises(RuntimeError):
            sample_data.prepare_database()
    assert inspect(engine).get_table_names() == []


def test_reset_replaces_everything(api, add):
    add("organizations", name="Mine")
    sample_data.reset()
    assert count(organizations) == 25
    assert count(organizations, organizations.c.name == "Mine") == 0


@pytest.mark.skipif(not hasattr(time, "tzset"), reason="Windows can't change its time zone for one program")
@pytest.mark.parametrize("zone", ["Pacific/Kiritimati", "Pacific/Pago_Pago"])
def test_today_is_the_computers_own_date(api, add, monkeypatch, zone):
    """These two zones are 25 hours apart, so at least one is on a different date from UTC."""
    monkeypatch.setenv("TZ", zone)
    time.tzset()
    try:
        deal = api.patch(f"/api/deals/{add('deals')['id']}", json={"stage": "Won"}).json()
        assert deal["close_date"] == time.strftime("%Y-%m-%d")
        assert api.get("/api/dashboard").json()["months"][-1]["deals_won"] == 1
    finally:
        monkeypatch.undo()
        time.tzset()
