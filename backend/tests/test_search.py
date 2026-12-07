"""Search finds organizations, contacts and deals by part of a name, ignoring case the same way on SQLite and Postgres."""

import pytest


def search(api, q):
    response = api.get("/api/search", params={"q": q})
    assert response.status_code == 200, response.text
    return response.json()


def names(found, kind):
    return [row["name"] for row in found[kind]]


def test_finds_each_kind_by_part_of_a_name_in_any_case(api, add):
    acme = add("organizations", name="Acme Florists")
    add("contacts", name="Flora Mendes", organization_id=acme["id"])
    add("deals", name="Floral displays", organization_id=acme["id"])
    add("organizations", name="Northwind")
    found = search(api, "FLOR")
    assert names(found, "organizations") == ["Acme Florists"]
    assert found["contacts"] == [{"id": 1, "name": "Flora Mendes", "organization_name": "Acme Florists"}]
    assert found["deals"][0]["organization_name"] == "Acme Florists"


def test_ignores_case_on_every_letter_not_only_a_to_z(api, add):
    add("contacts", name="Émile Ørsted")
    assert names(search(api, "émile ø"), "contacts") == ["Émile Ørsted"]


@pytest.mark.parametrize("q", ["%", "_", "\\"])
def test_wildcards_match_only_themselves(api, add, q):
    add("organizations", name="Plain")
    add("organizations", name=f"Odd {q} name")
    assert names(search(api, q), "organizations") == [f"Odd {q} name"]


def test_at_most_five_of_each_kind_in_name_order(api, add):
    for letter in "GFEDCBA":
        add("organizations", name=f"{letter} Store")
    assert names(search(api, "store"), "organizations") == ["A Store", "B Store", "C Store", "D Store", "E Store"]


@pytest.mark.parametrize("q", ["", "   "])
def test_nothing_to_search_for_finds_nothing(api, add, q):
    add("organizations")
    assert search(api, q) == {"organizations": [], "contacts": [], "deals": []}


def test_a_contact_or_deal_with_no_organization(api, add):
    add("contacts", name="Solo")
    assert search(api, "solo")["contacts"] == [{"id": 1, "name": "Solo", "organization_name": None}]


def test_too_long_a_search_is_refused(api):
    assert api.get("/api/search", params={"q": "x" * 201}).status_code == 422


def test_signed_out_is_refused(signed_out_api):
    assert signed_out_api.get("/api/search", params={"q": "a"}).status_code == 401
