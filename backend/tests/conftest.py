import os
import tempfile
from pathlib import Path

# Set before the app is imported, so the tests never open the user's own database or reach Supabase,
# whatever .env or the shell says.
for name in list(os.environ):
    if name == "DATABASE_URL" or name.startswith("SUPABASE_"):
        del os.environ[name]
os.environ["SUPABASE_URL"] = "https://supabase.invalid"
os.environ["ACCOUNTABLE_DATABASE"] = str(Path(tempfile.mkdtemp()) / "test.db")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import MetaData

from backend.auth import User
from backend.crm import tables  # noqa: F401
from backend.database import engine, migrate
from backend.main import app
from backend.tests.tokens import PAT, token


def client(user: User | None) -> TestClient:
    headers = {"authorization": f"Bearer {token(user)}"} if user else {}
    return TestClient(app, base_url="http://localhost", headers=headers)


@pytest.fixture
def api():
    """The API, signed in as Pat, with an empty database."""
    everything = MetaData()
    everything.reflect(engine)
    everything.drop_all(engine)
    with engine.begin() as db:
        migrate(db)
    return client(PAT)


@pytest.fixture
def api_as(api):
    """The API, signed in as someone else, on the same database as `api`."""
    return client


@pytest.fixture
def signed_out_api(api):
    return client(None)


@pytest.fixture
def add(api):
    """Adds a record, filling in whatever the test doesn't care about."""
    defaults = {
        "organizations": {"name": "Acme"},
        "contacts": {"name": "Ana"},
        "deals": {"name": "Desks", "stage": "New", "value_cents": 100_000, "close_date": "2099-01-31"},
        "activities": {"type": "note", "description": "Hello"},
    }

    def add(kind, **values):
        response = api.post(f"/api/{kind}", json=defaults[kind] | values)
        assert response.status_code == 201, response.text
        return response.json()

    return add
