"""Who is signed in, taken from the Supabase token that comes with each request, and never from anything else in it."""

import os
from collections.abc import Callable
from dataclasses import dataclass
from functools import cache
from typing import Annotated, Any

import jwt
from fastapi import Depends, HTTPException, Request
from sqlalchemy import Column, Connection, String, Table, func, select
from sqlalchemy.dialects import postgresql, sqlite

from backend.database import metadata

SIGN_IN = "Sign in to continue."

# Everyone who has changed something, as Supabase last described them, so their name stays on what they did.
users = Table(
    "users",
    metadata,
    Column("id", String, primary_key=True),  # Supabase's id for the user
    Column("name", String, nullable=False, default=""),
    Column("email", String, nullable=False, default=""),
)


@dataclass(frozen=True)
class User:
    id: str
    name: str
    email: str


def supabase_url() -> str:
    return os.environ.get("SUPABASE_URL", "").rstrip("/")


@cache
def supabase_keys() -> jwt.PyJWKClient:
    """Supabase's public keys, fetched when first needed and kept, and fetched again for a key not seen before."""
    return jwt.PyJWKClient(f"{supabase_url()}/auth/v1/.well-known/jwks.json", lifespan=3600, timeout=10)


def supabase_signing_key(token: str) -> Any:
    """The key a token says it was signed with."""
    return supabase_keys().get_signing_key_from_jwt(token)


# The tests replace this with a key of their own.
signing_key: Callable[[str], Any] = supabase_signing_key


def current_user(request: Request) -> User:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(401, SIGN_IN)
    try:
        claims = jwt.decode(
            token,
            signing_key(token),
            algorithms=["ES256"],
            audience="authenticated",
            issuer=f"{supabase_url()}/auth/v1",
            options={"require": ["exp", "sub", "aud", "iss"]},
        )
    except jwt.PyJWKClientConnectionError:
        raise HTTPException(503, "Can't check your sign-in right now. Try again in a moment.") from None
    except jwt.PyJWTError:
        raise HTTPException(401, SIGN_IN) from None
    about = claims.get("user_metadata") or {}
    name = about.get("full_name") or about.get("name") or ""
    return User(id=claims["sub"], name=str(name).strip(), email=str(claims.get("email") or ""))


SignedIn = Annotated[User, Depends(current_user)]


def remember(db: Connection, user: User) -> str:
    """Keeps the user's latest name and email, and returns their id to record on what they change."""
    insert = (postgresql if db.dialect.name == "postgresql" else sqlite).insert(users)
    db.execute(
        insert.values(id=user.id, name=user.name, email=user.email).on_conflict_do_update(
            index_elements=[users.c.id], set_={"name": user.name, "email": user.email}
        )
    )
    return user.id


def name_of(person):
    """Who a column points to, as their name, else their email. Null for nobody, which the app shows as sample data."""
    shown = func.coalesce(func.nullif(users.c.name, ""), users.c.email)
    return select(shown).where(users.c.id == person).scalar_subquery()
