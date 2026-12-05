"""Required fields, links between records, deletion, and timelines."""

from datetime import UTC, datetime, timedelta

import pytest


@pytest.mark.parametrize(
    "kind, values, message",
    [
        ("organizations", {"name": "  "}, "Name is required."),
        ("contacts", {}, "Name is required."),
        ("contacts", {"name": "Ana", "status": "friend"}, "Status"),
        ("deals", {"name": "Desks", "stage": "New", "value_cents": 1}, "Close date is required."),
        ("deals", {"name": "Desks", "stage": "New", "close_date": "2099-01-31"}, "Value is required."),
        ("deals", {"name": "Desks", "value_cents": 1, "close_date": "2099-01-31"}, "Stage is required."),
        ("deals", {"name": "Desks", "stage": "New", "value_cents": -1, "close_date": "2099-01-31"}, "Value"),
        ("deals", {"name": "Desks", "stage": "New", "value_cents": 10**11, "close_date": "2099-01-31"}, "Value"),
        (
            "deals",
            {"name": "Desks", "stage": "New", "value_cents": 1, "close_date": "2099-01-31", "probability": 101},
            "Probability",
        ),
        ("activities", {"type": "call", "description": "Hi"}, "one contact or one deal"),
        ("activities", {"type": "call", "description": "Hi", "contact_id": 1, "deal_id": 1}, "one contact or one deal"),
        ("activities", {"type": "call", "description": " ", "deal_id": 1}, "Description is required."),
        (
            "activities",
            {"type": "call", "description": "Hi", "deal_id": 1, "happened_at": "2099-01-01T00:00:00Z"},
            "future",
        ),
    ],
)
def test_refused_with_a_plain_message(api, kind, values, message):
    response = api.post(f"/api/{kind}", json=values)
    assert response.status_code == 422
    assert message in response.json()["detail"]


def test_editing_cant_empty_a_required_field(api, add):
    add("organizations"), add("contacts"), add("deals")
    for kind in ["organizations", "contacts", "deals"]:
        assert api.patch(f"/api/{kind}/1", json={"name": ""}).status_code == 422
        assert api.patch(f"/api/{kind}/1", json={"name": None}).status_code == 422
    assert api.patch("/api/deals/1", json={"close_date": None}).status_code == 422


def test_defaults_and_duplicates(add):
    assert add("contacts")["status"] == "lead"
    assert add("contacts")["name"] == "Ana"
    assert add("deals", stage="Proposal")["probability"] == 50


def test_editing_changes_only_whats_sent(api, add):
    organization = add("organizations", industry="Retail", notes="Old")
    edited = api.patch(f"/api/organizations/{organization['id']}", json={"notes": "New"}).json()
    assert (edited["name"], edited["industry"], edited["notes"]) == ("Acme", "Retail", "New")


def test_a_missing_record(api):
    for kind in ["organizations", "contacts", "deals"]:
        assert api.get(f"/api/{kind}/9").status_code == 404
        assert api.patch(f"/api/{kind}/9", json={"name": "x"}).status_code == 404
        assert api.delete(f"/api/{kind}/9").status_code == 404
    assert api.post("/api/deals/9/move", json={"stage": "New", "place": 0}).status_code == 404
    assert api.patch("/api/activities/9", json={"done": True}).status_code == 404


def test_a_link_to_a_missing_record(api, add):
    deal = {"name": "Desks", "stage": "New", "value_cents": 1, "close_date": "2099-01-31", "contact_id": 9}
    assert api.post("/api/deals", json=deal).status_code == 422
    assert api.post("/api/contacts", json={"name": "Ana", "organization_id": 9}).status_code == 422


def test_choosing_a_main_contact_fills_in_their_organization(api, add):
    acme, other = add("organizations"), add("organizations", name="Other")
    contact = add("contacts", organization_id=acme["id"])
    assert add("deals", contact_id=contact["id"])["organization_name"] == "Acme"
    assert add("deals", contact_id=contact["id"], organization_id=other["id"])["organization_name"] == "Other"
    deal = add("deals")
    edited = api.patch(f"/api/deals/{deal['id']}", json={"contact_id": contact["id"]}).json()
    assert edited["organization_name"] == "Acme"


def test_deleting_an_organization_keeps_its_contacts_and_deals(api, add):
    organization = add("organizations")
    add("contacts", organization_id=organization["id"])
    add("deals", organization_id=organization["id"])
    add("deals", organization_id=organization["id"], stage="Won", close_date="2020-01-01")
    listed = api.get("/api/organizations").json()[0]
    assert (listed["contact_count"], listed["deal_count"], listed["open_deal_count"]) == (1, 2, 1)
    assert api.delete(f"/api/organizations/{organization['id']}").status_code == 204
    assert [c["organization_id"] for c in api.get("/api/contacts").json()] == [None]
    assert [d["organization_id"] for d in api.get("/api/deals").json()] == [None, None]


def test_deleting_a_contact_deletes_their_activities_and_keeps_their_deals(api, add):
    contact = add("contacts")
    deal = add("deals", contact_id=contact["id"])
    add("activities", contact_id=contact["id"])
    add("activities", deal_id=deal["id"], description="On the deal")
    listed = api.get("/api/contacts").json()[0]
    assert (listed["activity_count"], listed["deal_count"]) == (1, 1)
    api.delete(f"/api/contacts/{contact['id']}")
    deal = api.get(f"/api/deals/{deal['id']}").json()
    assert deal["contact_id"] is None
    assert [e["description"] for e in api.get("/api/dashboard").json()["recent_activity"]] == ["On the deal"]


def test_deleting_a_deal_deletes_its_timeline(api, add):
    organization, contact = add("organizations"), add("contacts")
    deal = add("deals", contact_id=contact["id"], organization_id=organization["id"])
    add("activities", deal_id=deal["id"])
    api.patch(f"/api/deals/{deal['id']}", json={"stage": "Won"})
    listed = api.get("/api/deals").json()[0]
    assert (listed["activity_count"], listed["stage_change_count"]) == (1, 1)
    api.delete(f"/api/deals/{deal['id']}")
    assert api.get("/api/dashboard").json()["recent_activity"] == []
    assert len(api.get("/api/organizations").json()) == len(api.get("/api/contacts").json()) == 1


def test_a_record_comes_with_its_links(api, add):
    organization = add("organizations")
    contact = add("contacts", organization_id=organization["id"])
    add("deals", contact_id=contact["id"])
    add("contacts", name="Someone else"), add("deals", name="Something else")
    page = api.get(f"/api/organizations/{organization['id']}").json()
    assert [c["name"] for c in page["contacts"]] == ["Ana"]
    assert [d["name"] for d in page["deals"]] == ["Desks"]
    page = api.get(f"/api/contacts/{contact['id']}").json()
    assert page["organization_name"] == "Acme"
    assert [d["name"] for d in page["deals"]] == ["Desks"]


def test_a_timeline_is_newest_first_and_a_contacts_includes_their_deals(api, add):
    contact = add("contacts")
    deal = add("deals", contact_id=contact["id"])
    add("activities", deal_id=deal["id"], description="1", happened_at="2026-01-01T10:00:00Z")
    # 09:30 in New York is 14:30 in UTC, so this one is later.
    add("activities", contact_id=contact["id"], description="2", happened_at="2026-01-01T09:30:00-05:00")
    add("activities", deal_id=add("deals")["id"], description="Another deal")
    api.patch(f"/api/deals/{deal['id']}", json={"stage": "Proposal"})

    entries = api.get(f"/api/contacts/{contact['id']}").json()["timeline"]
    assert [(e["kind"], e["description"], e["deal_name"]) for e in entries] == [
        ("stage_change", "Moved from New to Proposal", "Desks"),
        ("activity", "2", None),
        ("activity", "1", "Desks"),
    ]
    assert entries[1]["at"] == "2026-01-01T14:30:00+00:00"
    entries = api.get(f"/api/deals/{deal['id']}").json()["timeline"]
    assert [e["description"] for e in entries] == ["Moved from New to Proposal", "1"]


def test_activities(api, add):
    contact = add("contacts")
    activity = add("activities", contact_id=contact["id"], follow_up_date="2026-01-05")
    happened_at = datetime.fromisoformat(activity["happened_at"])
    assert datetime.now(UTC) - happened_at < timedelta(seconds=10)

    def edit(**changes):
        response = api.patch(f"/api/activities/{activity['id']}", json=changes)
        assert response.status_code == 200, response.text
        return response.json()

    assert edit(done=True)["done"] is True
    assert edit(done=False)["done"] is False
    assert edit(done=True, description="Edited")["description"] == "Edited"
    # Only a follow-up can be done.
    assert edit(follow_up_date=None)["done"] is False
    assert edit(done=True)["done"] is False
    assert api.patch(f"/api/activities/{activity['id']}", json={"contact_id": None}).status_code == 422
    assert api.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert api.get(f"/api/contacts/{contact['id']}").json()["timeline"] == []
