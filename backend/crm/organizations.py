"""Organizations: the companies we do business with."""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlalchemy import Connection, func, select

from backend.auth import SignedIn, name_of, remember
from backend.crm.contacts import list_contacts
from backend.crm.deals import CLOSED, list_deals
from backend.crm.tables import RequiredText, Text, contacts, deals, organizations
from backend.database import engine

router = APIRouter(prefix="/api/organizations")


class OrganizationChanges(BaseModel, extra="forbid"):
    name: RequiredText = ""
    website: Text = ""
    industry: Text = ""
    notes: Text = ""


class NewOrganization(OrganizationChanges):
    name: RequiredText


def list_organizations(db: Connection, *where) -> list[dict]:
    def count(table, *conditions):
        linked = table.c.organization_id == organizations.c.id
        return select(func.count()).where(linked, *conditions).correlate(organizations).scalar_subquery()

    query = (
        select(
            organizations,
            count(contacts).label("contact_count"),
            count(deals).label("deal_count"),
            count(deals, deals.c.stage.not_in(CLOSED)).label("open_deal_count"),
            name_of(organizations.c.created_by).label("created_by_name"),
            name_of(organizations.c.updated_by).label("updated_by_name"),
        )
        .where(*where)
        .order_by(func.lower(organizations.c.name), organizations.c.id)
    )
    return [dict(row) for row in db.execute(query).mappings()]


def get_organization(db: Connection, id: int) -> dict:
    found = list_organizations(db, organizations.c.id == id)
    if not found:
        raise HTTPException(404, "This organization no longer exists.")
    return found[0]


@router.get("")
def get_organizations():
    with engine.begin() as db:
        return list_organizations(db)


@router.get("/{id}")
def get_organization_page(id: int):
    with engine.begin() as db:
        return get_organization(db, id) | {
            "contacts": list_contacts(db, contacts.c.organization_id == id),
            "deals": list_deals(db, deals.c.organization_id == id),
        }


@router.post("", status_code=201)
def add_organization(new: NewOrganization, user: SignedIn):
    with engine.begin() as db:
        by = remember(db, user)
        values = new.model_dump() | {"created_by": by, "updated_by": by}
        id = db.execute(organizations.insert().values(values).returning(organizations.c.id)).scalar_one()
        return get_organization(db, id)


@router.patch("/{id}")
def edit_organization(id: int, changes: OrganizationChanges, user: SignedIn):
    with engine.begin() as db:
        get_organization(db, id)
        if values := changes.model_dump(exclude_unset=True):
            values["updated_by"] = remember(db, user)
            db.execute(organizations.update().where(organizations.c.id == id).values(values))
        return get_organization(db, id)


@router.delete("/{id}", status_code=204)
def delete_organization(id: int):
    with engine.begin() as db:
        get_organization(db, id)
        db.execute(organizations.delete().where(organizations.c.id == id))
