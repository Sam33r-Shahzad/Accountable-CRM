import os
import tempfile
from pathlib import Path

# Set before the app is imported, so the tests never open the user's own database.
os.environ["ACCOUNTABLE_DATABASE"] = str(Path(tempfile.mkdtemp()) / "test.db")

import pytest
from fastapi.testclient import TestClient

from backend.crm import tables  # noqa: F401
from backend.database import engine, metadata
from backend.main import app


@pytest.fixture
def api():
    """The API, with an empty database."""
    metadata.drop_all(engine)
    metadata.create_all(engine)
    return TestClient(app, base_url="http://localhost")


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
