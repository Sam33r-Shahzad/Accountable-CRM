"""Contacts: the people we deal with."""

from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlalchemy import Connection, func, select

from backend.auth import SignedIn, name_of, remember
from backend.crm.activities import timeline
from backend.crm.deals import list_deals
from backend.crm.tables import RequiredText, Text, activities, contacts, deals, organizations
from backend.database import engine

router = APIRouter(prefix="/api/contacts")


class ContactChanges(BaseModel, extra="forbid"):
    name: RequiredText = ""
    email: Text = ""
    phone: Text = ""
    job_title: Text = ""
    organization_id: int | None = None
    status: Literal["lead", "qualified", "customer"] = "lead"


class NewContact(ContactChanges):
    name: RequiredText


def list_contacts(db: Connection, *where) -> list[dict]:
    query = (
        select(
            contacts,
            organizations.c.name.label("organization_name"),
            select(func.count())
            .where(activities.c.contact_id == contacts.c.id)
            .correlate(contacts)
            .scalar_subquery()
            .label("activity_count"),
            select(func.count())
            .where(deals.c.contact_id == contacts.c.id)
            .correlate(contacts)
            .scalar_subquery()
            .label("deal_count"),
            name_of(contacts.c.created_by).label("created_by_name"),
            name_of(contacts.c.updated_by).label("updated_by_name"),
        )
        .outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
        .where(*where)
        .order_by(func.lower(contacts.c.name), contacts.c.id)
    )
    return [dict(row) for row in db.execute(query).mappings()]


def get_contact(db: Connection, id: int) -> dict:
    found = list_contacts(db, contacts.c.id == id)
    if not found:
        raise HTTPException(404, "This contact no longer exists.")
    return found[0]


@router.get("")
def get_contacts():
    with engine.begin() as db:
        return list_contacts(db)


@router.get("/{id}")
def get_contact_page(id: int):
    with engine.begin() as db:
        return get_contact(db, id) | {
            "deals": list_deals(db, deals.c.contact_id == id),
            "timeline": timeline(db, contact_id=id),
        }


@router.post("", status_code=201)
def add_contact(new: NewContact, user: SignedIn):
    with engine.begin() as db:
        by = remember(db, user)
        values = new.model_dump() | {"created_by": by, "updated_by": by}
        id = db.execute(contacts.insert().values(values).returning(contacts.c.id)).scalar_one()
        return get_contact(db, id)


@router.patch("/{id}")
def edit_contact(id: int, changes: ContactChanges, user: SignedIn):
    with engine.begin() as db:
        get_contact(db, id)
        if values := changes.model_dump(exclude_unset=True):
            values["updated_by"] = remember(db, user)
            db.execute(contacts.update().where(contacts.c.id == id).values(values))
        return get_contact(db, id)


@router.delete("/{id}", status_code=204)
def delete_contact(id: int):
    with engine.begin() as db:
        get_contact(db, id)
        db.execute(contacts.delete().where(contacts.c.id == id))
