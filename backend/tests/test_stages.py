"""What happens when a deal changes stage, by dragging or in its form."""

from datetime import date, timedelta

import pytest

TODAY = date.today().isoformat()
YESTERDAY = (date.today() - timedelta(days=1)).isoformat()
TOMORROW = (date.today() + timedelta(days=1)).isoformat()
EXPECTED = "2099-01-31"


@pytest.fixture(params=["drag", "form"])
def change_stage(request, api):
    """Every rule has to hold for both ways of changing a stage."""

    def change(deal, stage):
        if request.param == "drag":
            response = api.post(f"/api/deals/{deal['id']}/move", json={"stage": stage, "place": 0})
        else:
            response = api.patch(f"/api/deals/{deal['id']}", json={"stage": stage})
        assert response.status_code == 200, response.text
        return api.get(f"/api/deals/{deal['id']}").json()

    return change


def moves(deal):
    return [(e["from_stage"], e["to_stage"]) for e in deal["timeline"] if e["kind"] == "stage_change"]


@pytest.mark.parametrize(
    "stage, probability", [("Qualified", 25), ("Proposal", 50), ("Negotiation", 75), ("Won", 100), ("Lost", 0)]
)
def test_takes_the_new_stages_probability_and_logs_the_move(add, change_stage, stage, probability):
    deal = change_stage(add("deals", probability=33), stage)
    assert (deal["stage"], deal["probability"]) == (stage, probability)
    assert moves(deal) == [("New", stage)]


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_closing_sets_the_close_date_to_today(add, change_stage, stage):
    deal = change_stage(add("deals"), stage)
    assert deal["close_date"] == TODAY


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_reopening_brings_back_the_expected_close_date(add, change_stage, stage):
    deal = change_stage(change_stage(add("deals", stage="Proposal"), stage), "Proposal")
    assert (deal["close_date"], deal["probability"]) == (EXPECTED, 50)
    assert moves(deal) == [(stage, "Proposal"), ("Proposal", stage)]


def test_moving_between_won_and_lost_sets_the_close_date_to_today(api, add, change_stage):
    deal = change_stage(add("deals", stage="Proposal"), "Won")
    api.patch(f"/api/deals/{deal['id']}", json={"close_date": YESTERDAY})
    deal = change_stage(deal, "Lost")
    assert deal["close_date"] == TODAY
    assert deal["last_open_stage"] == "Proposal"


def test_winning_makes_the_main_contact_a_customer_who_stays_one(api, add, change_stage):
    contact = add("contacts")
    deal = change_stage(add("deals", contact_id=contact["id"]), "Won")
    assert api.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"
    change_stage(deal, "New")
    assert api.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"


def test_losing_leaves_the_main_contact_alone(api, add, change_stage):
    contact = add("contacts")
    change_stage(add("deals", contact_id=contact["id"]), "Lost")
    assert api.get(f"/api/contacts/{contact['id']}").json()["status"] == "lead"


def test_figures_sent_with_a_new_stage_replace_the_automatic_ones(api, add):
    deal = add("deals")
    changes = {"stage": "Proposal", "probability": 60, "close_date": "2099-06-01"}
    deal = api.patch(f"/api/deals/{deal['id']}", json=changes).json()
    assert (deal["probability"], deal["close_date"]) == (60, "2099-06-01")
    changes = {"stage": "Won", "probability": 60, "close_date": YESTERDAY}
    deal = api.patch(f"/api/deals/{deal['id']}", json=changes).json()
    assert (deal["probability"], deal["close_date"]) == (100, YESTERDAY)
    # The expected date isn't replaced by the date it was won.
    assert deal["expected_close_date"] == "2099-06-01"


def test_a_probability_set_by_hand_is_kept_until_the_stage_changes(api, add):
    deal = add("deals", probability=33)
    api.patch(f"/api/deals/{deal['id']}", json={"name": "Chairs", "stage": "New"})
    api.post(f"/api/deals/{deal['id']}/move", json={"stage": "New", "place": 0})
    deal = api.get(f"/api/deals/{deal['id']}").json()
    assert deal["probability"] == 33
    assert deal["timeline"] == []


def test_a_closed_deals_probability_is_fixed(api, add):
    deal = add("deals", stage="Won", close_date=TODAY, probability=50)
    assert deal["probability"] == 100
    assert api.patch(f"/api/deals/{deal['id']}", json={"probability": 50}).json()["probability"] == 100


def test_a_deal_created_as_won(api, add):
    contact = add("contacts")
    deal = add("deals", stage="Won", close_date=YESTERDAY, contact_id=contact["id"])
    assert (deal["close_date"], deal["expected_close_date"]) == (YESTERDAY, YESTERDAY)
    assert deal["last_open_stage"] == "New"
    assert api.get(f"/api/deals/{deal['id']}").json()["timeline"] == []
    assert api.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"


def test_a_new_main_contact_on_a_won_deal_doesnt_become_a_customer(api, add):
    deal = add("deals", stage="Won", close_date=TODAY)
    contact = add("contacts")
    api.patch(f"/api/deals/{deal['id']}", json={"contact_id": contact["id"]})
    assert api.get(f"/api/contacts/{contact['id']}").json()["status"] == "lead"


def test_a_closed_deals_close_date_cant_be_in_the_future(api, add):
    new = {"name": "Desks", "stage": "Won", "value_cents": 1, "close_date": TOMORROW}
    assert api.post("/api/deals", json=new).status_code == 422
    deal = add("deals")
    assert api.patch(f"/api/deals/{deal['id']}", json={"stage": "Lost", "close_date": TOMORROW}).status_code == 422
    assert api.get(f"/api/deals/{deal['id']}").json()["stage"] == "New"


def column(api, stage):
    deals = [d for d in api.get("/api/deals").json() if d["stage"] == stage]
    return [d["name"] for d in sorted(deals, key=lambda d: d["position"])]


def test_places_in_a_column(api, add):
    a, b, c = (add("deals", name=name) for name in "abc")
    assert column(api, "New") == ["c", "b", "a"]  # new deals go to the top
    api.post(f"/api/deals/{c['id']}/move", json={"stage": "New", "place": 1})
    assert column(api, "New") == ["b", "c", "a"]
    api.post(f"/api/deals/{b['id']}/move", json={"stage": "New", "place": 99})
    assert column(api, "New") == ["c", "a", "b"]
    add("deals", name="d", stage="Proposal")
    add("deals", name="e", stage="Proposal")
    api.post(f"/api/deals/{a['id']}/move", json={"stage": "Proposal", "place": 1})
    assert column(api, "Proposal") == ["e", "a", "d"]
    assert column(api, "New") == ["c", "b"]
    api.patch(f"/api/deals/{b['id']}", json={"stage": "Proposal"})  # from a form, to the top
    assert column(api, "Proposal") == ["b", "e", "a", "d"]


def test_a_move_returns_every_deal(api, add):
    deal = add("deals")
    moved = api.post(f"/api/deals/{deal['id']}/move", json={"stage": "Won", "place": 0}).json()
    assert moved == api.get("/api/deals").json()
