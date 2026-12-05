"""There's no sign-in, so only this app, on this computer, can use the API."""

import pytest

NEW = {"name": "Acme"}


def test_this_app_is_accepted(api):
    headers = {"host": "localhost:5173", "origin": "http://localhost:5173"}
    assert api.post("/api/organizations", json=NEW, headers=headers).status_code == 201


@pytest.mark.parametrize(
    "headers, status",
    [
        ({"host": "localhost:5173", "origin": "https://evil.example"}, 403),
        ({"host": "localhost:5173", "origin": "http://localhost:3000"}, 403),
        ({"host": "localhost:5173", "origin": "null"}, 403),
        ({"host": "evil.example", "origin": "http://evil.example"}, 403),  # a site pointing its name at this computer
        ({"host": "localhost:5173", "content-type": "text/plain"}, 415),  # what a plain HTML form can send
    ],
)
def test_others_are_refused(api, headers, status):
    assert (
        api.post(
            "/api/organizations", content='{"name": "Acme"}', headers={"content-type": "application/json"} | headers
        ).status_code
        == status
    )
    assert api.get("/api/organizations").json() == []


def test_another_website_cant_delete(api, add):
    add("organizations")
    headers = {"origin": "https://evil.example"}
    assert api.delete("/api/organizations/1", headers=headers).status_code == 403
