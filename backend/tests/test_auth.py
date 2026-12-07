"""Signed out, every API route refuses. The user comes only from Supabase's token."""

from datetime import UTC, datetime, timedelta

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from sqlalchemy import select

from backend import auth
from backend.auth import User, users
from backend.database import engine
from backend.main import app
from backend.tests.tokens import LEE, PAT, token

API_ROUTES = [
    (method.upper(), path.replace("{id}", "1"))
    for path, methods in app.openapi()["paths"].items()
    if path.startswith("/api/")
    for method in methods
]


def test_every_api_route_is_listed():
    assert len(API_ROUTES) >= 16


@pytest.mark.parametrize("method, path", API_ROUTES)
def test_every_api_route_refuses_without_a_token(signed_out_api, method, path):
    response = signed_out_api.request(method, path, json={})
    assert response.status_code == 401
    assert response.json()["detail"] == "Sign in to continue."


@pytest.mark.parametrize(
    "authorization",
    [
        f"Bearer {token(exp=datetime.now(UTC) - timedelta(minutes=1))}",
        f"Bearer {token(key=ec.generate_private_key(ec.SECP256R1()))}",
        f"Bearer {token(aud='anon')}",
        f"Bearer {token(iss='https://another.supabase.co/auth/v1')}",
        f"Basic {token()}",
        "Bearer not-a-token",
        "Bearer",
    ],
    ids=["expired", "another key", "another audience", "another project", "not bearer", "nonsense", "empty"],
)
def test_a_bad_token_is_refused(signed_out_api, authorization):
    response = signed_out_api.get("/api/organizations", headers={"authorization": authorization})
    assert response.status_code == 401


def test_a_token_signed_another_way_is_refused(signed_out_api):
    unsigned = jwt.encode(
        {"sub": PAT.id, "aud": "authenticated"}, "a shared secret, long enough to be accepted", algorithm="HS256"
    )
    assert signed_out_api.get("/api/organizations", headers={"authorization": f"Bearer {unsigned}"}).status_code == 401


def test_a_good_token_works(api):
    assert api.get("/api/organizations").status_code == 200


def test_the_user_comes_from_the_token_not_the_request(api):
    response = api.post("/api/organizations", json={"name": "Acme", "created_by": LEE.id})
    assert response.status_code == 422  # who added it can't be sent
    organization = api.post("/api/organizations", json={"name": "Acme"}, headers={"x-user": LEE.id}).json()
    assert organization["created_by_name"] == "Pat Tester"


@pytest.mark.parametrize(
    "about, name",
    [({"full_name": " Pat Tester "}, "Pat Tester"), ({"name": "Pat"}, "Pat"), ({}, ""), (None, "")],
)
def test_the_name_is_the_full_name_then_the_name_then_nothing(api_as, about, name):
    client = api_as(PAT)
    client.headers["authorization"] = f"Bearer {token(user_metadata=about)}"
    client.post("/api/organizations", json={"name": "Acme"})
    with engine.begin() as db:
        assert db.execute(select(users.c.name, users.c.email)).one() == (name, PAT.email)


def test_supabase_unreachable_says_so(signed_out_api, monkeypatch):
    def unreachable(_token):
        raise jwt.PyJWKClientConnectionError("no connection")

    monkeypatch.setattr(auth, "signing_key", unreachable)
    response = signed_out_api.get("/api/organizations", headers={"authorization": f"Bearer {token()}"})
    assert response.status_code == 503
    assert response.json()["detail"] == "Can't check your sign-in right now. Try again in a moment."


def test_supabases_keys_come_from_the_project(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://abc.supabase.co/")
    auth.supabase_keys.cache_clear()
    try:
        assert auth.supabase_keys().uri == "https://abc.supabase.co/auth/v1/.well-known/jwks.json"
    finally:
        auth.supabase_keys.cache_clear()


def test_there_are_no_docs_pages(signed_out_api):
    for path in ("/docs", "/redoc", "/openapi.json"):
        assert "openapi" not in signed_out_api.get(path).text


def test_a_user_with_no_name(api_as):
    assert api_as(User(id="x", name="", email="x@example.test")).get("/api/organizations").status_code == 200
