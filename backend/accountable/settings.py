"""Which copy is running, read from the backend's own environment and never from .env (C8).

None of the three settings is the local copy. All three is the shared app. Some but
not all is a mistake, so the backend stops and names the ones missing.
"""

import os
from dataclasses import dataclass

from sqlalchemy import URL, make_url
from sqlalchemy.exc import ArgumentError

NAMES = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")

POSTGRES_SCHEMES = {"postgres", "postgresql", "postgresql+psycopg"}


class SettingsError(RuntimeError):
    pass


@dataclass(frozen=True)
class Shared:
    """The shared app's settings. The URL hides its password when printed."""

    database_url: URL
    supabase_url: str
    supabase_publishable_key: str


def load() -> Shared | None:
    """The shared app's settings, or None for the local copy."""
    values = {name: os.environ.get(name, "").strip() for name in NAMES}
    missing = [name for name, value in values.items() if not value]
    if len(missing) == len(NAMES):
        return None
    if missing:
        raise SettingsError(
            "Set all three of DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for the shared app, "
            f"or none of them for the local copy. Missing: {_and(missing)}."
        )
    return Shared(
        database_url=_postgres_url(values["DATABASE_URL"]),
        supabase_url=values["SUPABASE_URL"].rstrip("/"),
        supabase_publishable_key=values["SUPABASE_PUBLISHABLE_KEY"],
    )


def _postgres_url(value: str) -> URL:
    try:
        url = make_url(value)
    except ArgumentError:
        raise SettingsError("DATABASE_URL isn't a database address.") from None
    if url.drivername not in POSTGRES_SCHEMES:
        raise SettingsError("DATABASE_URL must be a Postgres address, starting postgresql://.")
    return url.set(drivername="postgresql+psycopg")


def _and(names: list[str]) -> str:
    return names[0] if len(names) == 1 else f"{', '.join(names[:-1])} and {names[-1]}"


COPILOT_KEY = "OPENROUTER_API_KEY"
COPILOT_MODEL = "OPENROUTER_MODEL"
DEFAULT_MODEL = "openrouter/free"
COPILOT_URL = "ACCOUNTABLE_OPENROUTER_URL"
DEFAULT_URL = "https://openrouter.ai/api/v1"


@dataclass(frozen=True)
class Copilot:
    """The Copilot's OpenRouter settings. The key is left out when printed, so it can't reach a log."""

    key: str
    model: str
    url: str = DEFAULT_URL
    """OpenRouter's API, or the end-to-end tests' stand-in when they set ACCOUNTABLE_OPENROUTER_URL."""

    def __repr__(self) -> str:
        return f"Copilot(model={self.model!r}, url={self.url!r})"


def copilot() -> Copilot | None:
    """The Copilot's settings, or None without a key. They never change which copy runs (C8, I19)."""
    key = os.environ.get(COPILOT_KEY, "").strip()
    if not key:
        return None
    return Copilot(
        key=key,
        model=os.environ.get(COPILOT_MODEL, "").strip() or DEFAULT_MODEL,
        url=os.environ.get(COPILOT_URL, "").strip().rstrip("/") or DEFAULT_URL,
    )
