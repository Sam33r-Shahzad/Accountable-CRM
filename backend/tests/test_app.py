"""Other websites can't use the API, and the built frontend is served at every address that isn't the API."""

import pytest

from backend import main

NEW = {"name": "Acme"}


def test_this_app_is_accepted(api):
    headers = {"host": "accountable.onrender.com", "origin": "https://accountable.onrender.com"}
    assert api.post("/api/organizations", json=NEW, headers=headers).status_code == 201


@pytest.mark.parametrize(
    "headers, status",
    [
        ({"host": "localhost:5173", "origin": "https://evil.example"}, 403),
        ({"host": "localhost:5173", "origin": "http://localhost:3000"}, 403),
        ({"host": "localhost:5173", "origin": "null"}, 403),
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


@pytest.fixture
def built(tmp_path, monkeypatch):
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<!doctype html><title>Accountable</title>")
    (tmp_path / "assets" / "app.js").write_text("console.log('hi')")
    monkeypatch.setattr(main, "BUILT", tmp_path)
    return tmp_path


@pytest.mark.parametrize("path", ["/", "/deals/12", "/contacts?status=lead"])
def test_every_page_is_the_app_and_needs_no_sign_in(signed_out_api, built, path):
    response = signed_out_api.get(path)
    assert response.status_code == 200
    assert "<title>Accountable</title>" in response.text


def test_the_apps_files_are_served(signed_out_api, built):
    assert signed_out_api.get("/assets/app.js").text == "console.log('hi')"


def test_files_outside_the_build_arent_served(signed_out_api, built):
    assert "Accountable" in signed_out_api.get("/../pyproject.toml").text


def test_an_unknown_api_address_is_not_found(api, built):
    assert api.get("/api/nothing").status_code == 404


def test_says_so_when_the_frontend_isnt_built(signed_out_api, tmp_path, monkeypatch):
    monkeypatch.setattr(main, "BUILT", tmp_path)
    assert signed_out_api.get("/").json()["detail"] == "The frontend hasn't been built. Run npm run build."
