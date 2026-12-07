"""Each record and activity records who added it and who last changed it, and each stage change who made it."""

import pytest

from backend.tests.tokens import LEE, PAT, User


@pytest.fixture
def lee(api_as):
    return api_as(LEE)


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals"])
def test_adding_records_who_added_and_who_changed(api, add, kind):
    record = add(kind)
    assert (record["created_by_name"], record["updated_by_name"]) == ("Pat Tester", "Pat Tester")
    assert api.get(f"/api/{kind}/{record['id']}").json()["created_by_name"] == "Pat Tester"
    assert api.get(f"/api/{kind}").json()[0]["created_by_name"] == "Pat Tester"


@pytest.mark.parametrize(
    "kind, changes",
    [("organizations", {"industry": "Retail"}), ("contacts", {"phone": "1"}), ("deals", {"value_cents": 5})],
)
def test_editing_records_who_last_changed(lee, add, kind, changes):
    record = add(kind)
    edited = lee.patch(f"/api/{kind}/{record['id']}", json=changes).json()
    # Someone with no name shows as their email.
    assert (edited["created_by_name"], edited["updated_by_name"]) == ("Pat Tester", "lee@example.test")


def test_an_edit_that_changes_nothing_isnt_a_change(lee, add):
    organization = add("organizations")
    assert lee.patch(f"/api/organizations/{organization['id']}", json={}).json()["updated_by_name"] == "Pat Tester"


def test_activities_record_who_added_and_changed_them(api, lee, add):
    deal = add("deals")
    activity = add("activities", deal_id=deal["id"], follow_up_date="2099-01-01")
    assert activity["created_by_name"] == "Pat Tester"
    done = lee.patch(f"/api/activities/{activity['id']}", json={"done": True}).json()
    assert (done["created_by_name"], done["updated_by_name"]) == ("Pat Tester", "lee@example.test")
    [entry] = api.get(f"/api/deals/{deal['id']}").json()["timeline"]
    assert entry["by_name"] == "Pat Tester"


@pytest.mark.parametrize("how", ["form", "drag"])
def test_a_stage_change_records_who_made_it_and_its_knock_on_changes(api, lee, add, how):
    contact = add("contacts")
    deal = add("deals", contact_id=contact["id"])
    if how == "form":
        lee.patch(f"/api/deals/{deal['id']}", json={"stage": "Won"})
    else:
        lee.post(f"/api/deals/{deal['id']}/move", json={"stage": "Won", "place": 0})
    page = api.get(f"/api/deals/{deal['id']}").json()
    assert page["updated_by_name"] == "lee@example.test"
    assert page["timeline"][0]["by_name"] == "lee@example.test"
    customer = api.get(f"/api/contacts/{contact['id']}").json()
    assert (customer["status"], customer["updated_by_name"]) == ("customer", "lee@example.test")
    assert api.get("/api/dashboard").json()["recent_activity"][0]["by_name"] == "lee@example.test"


def test_moving_within_a_column_only_arranges_the_board(lee, add):
    add("deals")
    deal = add("deals", name="Chairs")
    moved = lee.post(f"/api/deals/{deal['id']}/move", json={"stage": "New", "place": 1}).json()
    assert {row["updated_by_name"] for row in moved} == {"Pat Tester"}


def test_a_renamed_user_shows_their_new_name_everywhere(api_as, add):
    organization = add("organizations")
    renamed = api_as(User(id=PAT.id, name="Pat Smith", email=PAT.email))
    renamed.patch(f"/api/organizations/{organization['id']}", json={"notes": "Hi"})
    assert renamed.get(f"/api/organizations/{organization['id']}").json()["created_by_name"] == "Pat Smith"
