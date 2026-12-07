"""Activities, and the timelines they appear in together with stage changes."""

from datetime import UTC, date, datetime
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException
from pydantic import AfterValidator, AwareDatetime, BaseModel, model_validator
from sqlalchemy import Connection, or_, select

from backend.auth import SignedIn, name_of, remember
from backend.crm.tables import RequiredText, activities, contacts, deals, stage_changes
from backend.database import engine

router = APIRouter(prefix="/api/activities")


def not_in_the_future(time: datetime) -> datetime:
    if time > datetime.now(UTC):
        raise ValueError("An activity can't have happened in the future. Use a follow-up date instead.")
    return time


class ActivityChanges(BaseModel, extra="forbid"):
    type: Literal["note", "call", "email"] = "note"
    description: RequiredText = ""
    happened_at: Annotated[AwareDatetime, AfterValidator(not_in_the_future)] | None = None
    follow_up_date: date | None = None
    done: bool = False


class NewActivity(ActivityChanges):
    type: Literal["note", "call", "email"]
    description: RequiredText
    contact_id: int | None = None
    deal_id: int | None = None

    @model_validator(mode="after")
    def belongs_to_one_record(self):
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("An activity needs one contact or one deal.")
        return self


def with_authors(query):
    return query.add_columns(
        name_of(activities.c.created_by).label("created_by_name"),
        name_of(activities.c.updated_by).label("updated_by_name"),
    )


def get_activity(db: Connection, id: int) -> dict:
    row = db.execute(with_authors(select(activities)).where(activities.c.id == id)).mappings().first()
    if row is None:
        raise HTTPException(404, "This activity no longer exists.")
    return dict(row)


@router.post("", status_code=201)
def add_activity(new: NewActivity, user: SignedIn):
    values = new.model_dump()
    values["happened_at"] = new.happened_at or datetime.now(UTC)
    values["done"] = new.done and new.follow_up_date is not None
    with engine.begin() as db:
        values["created_by"] = values["updated_by"] = remember(db, user)
        id = db.execute(activities.insert().values(values).returning(activities.c.id)).scalar_one()
        return get_activity(db, id)


@router.patch("/{id}")
def edit_activity(id: int, changes: ActivityChanges, user: SignedIn):
    values = changes.model_dump(exclude_unset=True)
    if values.get("happened_at", ...) is None:
        del values["happened_at"]
    with engine.begin() as db:
        edited = {column: value for column, value in get_activity(db, id).items() if column in activities.c} | values
        # Only a follow-up can be done.
        edited["done"] = edited["done"] and edited["follow_up_date"] is not None
        edited["updated_by"] = remember(db, user)
        db.execute(activities.update().where(activities.c.id == id).values(edited))
        return get_activity(db, id)


@router.delete("/{id}", status_code=204)
def delete_activity(id: int):
    with engine.begin() as db:
        get_activity(db, id)
        db.execute(activities.delete().where(activities.c.id == id))


def timeline(
    db: Connection, *, contact_id: int | None = None, deal_id: int | None = None, limit: int | None = None
) -> list[dict]:
    """Activities and stage changes, newest first: a contact's, a deal's, or everyone's.

    A contact's timeline includes the deals where they are the main contact. `by_name` is who added each entry.
    """
    logged = (
        with_authors(
            select(
                activities,
                contacts.c.name.label("contact_name"),
                deals.c.name.label("deal_name"),
            )
        )
        .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
        .outerjoin(deals, activities.c.deal_id == deals.c.id)
        .order_by(activities.c.happened_at.desc(), activities.c.id.desc())
        .limit(limit)
    )
    moved = (
        select(stage_changes, deals.c.name.label("deal_name"), name_of(stage_changes.c.changed_by).label("by_name"))
        .join(deals)
        .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
        .limit(limit)
    )
    if deal_id is not None:
        logged = logged.where(deals.c.id == deal_id)
        moved = moved.where(deals.c.id == deal_id)
    if contact_id is not None:
        logged = logged.where(or_(activities.c.contact_id == contact_id, deals.c.contact_id == contact_id))
        moved = moved.where(deals.c.contact_id == contact_id)

    entries: list[dict[str, Any]] = [
        {"kind": "stage_change", "at": row["changed_at"], "contact_id": None, "contact_name": None}
        | {"description": f"Moved from {row['from_stage']} to {row['to_stage']}"}
        | dict(row)
        for row in db.execute(moved).mappings()
    ]
    entries += [
        {"kind": "activity", "at": row["happened_at"], "by_name": row["created_by_name"]} | dict(row)
        for row in db.execute(logged).mappings()
    ]
    return sorted(entries, key=lambda entry: entry["at"], reverse=True)[:limit]
