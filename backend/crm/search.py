"""Search across organizations, contacts and deals by part of a name, ignoring case."""

from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import Connection, Table, func, select

from backend.crm.tables import contacts, deals, organizations
from backend.database import engine

router = APIRouter(prefix="/api/search")

# The most of each kind, enough to pick from while typing.
LIMIT = 5


def find(db: Connection, table: Table, words: str) -> list[dict]:
    query = select(table.c.id, table.c.name).where(func.lower(table.c.name).contains(words.lower(), autoescape=True))
    if table is not organizations:
        # The organization tells apart people and deals with the same name.
        query = query.add_columns(organizations.c.name.label("organization_name")).outerjoin(
            organizations, table.c.organization_id == organizations.c.id
        )
    query = query.order_by(func.lower(table.c.name), table.c.id).limit(LIMIT)
    return [dict(row) for row in db.execute(query).mappings()]


@router.get("")
def search(q: Annotated[str, Query(max_length=200)] = ""):
    words = q.strip()
    with engine.begin() as db:
        return {
            kind: find(db, table, words) if words else []
            for kind, table in (("organizations", organizations), ("contacts", contacts), ("deals", deals))
        }
