"""Deals, and the rules for their stages. The stage rules are applied only here."""

from datetime import UTC, date, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import Connection, bindparam, func, select

from backend.crm.activities import timeline
from backend.crm.tables import RequiredText, activities, contacts, deals, organizations, stage_changes
from backend.database import engine

router = APIRouter(prefix="/api/deals")

# Each stage's usual probability of close, in pipeline order.
STAGES = {"New": 10, "Qualified": 25, "Proposal": 50, "Negotiation": 75, "Won": 100, "Lost": 0}
CLOSED = ("Won", "Lost")

Stage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]


class DealChanges(BaseModel, extra="forbid"):
    name: RequiredText = ""
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage = "New"
    value_cents: Annotated[int, Field(ge=0, le=99_999_999_999)] = 0
    probability: Annotated[int, Field(ge=0, le=100)] = 0
    close_date: date = date.min


class NewDeal(DealChanges):
    name: RequiredText
    stage: Stage
    value_cents: Annotated[int, Field(ge=0, le=99_999_999_999)]
    close_date: date


class Move(BaseModel, extra="forbid"):
    stage: Stage
    place: Annotated[int, Field(ge=0)]  # 0 is the top of the column


def list_deals(db: Connection, *where) -> list[dict]:
    query = (
        select(
            deals,
            # The one close date the app shows.
            func.coalesce(deals.c.closed_date, deals.c.expected_close_date).label("close_date"),
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
            select(func.count())
            .where(activities.c.deal_id == deals.c.id)
            .correlate(deals)
            .scalar_subquery()
            .label("activity_count"),
            select(func.count())
            .where(stage_changes.c.deal_id == deals.c.id)
            .correlate(deals)
            .scalar_subquery()
            .label("stage_change_count"),
        )
        .outerjoin(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
        .where(*where)
        .order_by(deals.c.position, deals.c.id)
    )
    return [dict(row) for row in db.execute(query).mappings()]


def get_deal(db: Connection, id: int) -> dict:
    found = list_deals(db, deals.c.id == id)
    if not found:
        raise HTTPException(404, "This deal no longer exists.")
    return found[0]


def put_in_column(db: Connection, id: int, stage: str, place: int) -> None:
    """Puts a deal at a place in its stage's column, and numbers the column again."""
    column = select(deals.c.id).where(deals.c.stage == stage, deals.c.id != id).order_by(deals.c.position, deals.c.id)
    ids = list(db.scalars(column))
    ids.insert(place, id)
    db.execute(
        deals.update().where(deals.c.id == bindparam("deal")).values(position=bindparam("place")),
        [{"deal": deal, "place": place} for place, deal in enumerate(ids)],
    )


def change_stage(db: Connection, deal: dict, stage: str) -> dict:
    """Records a deal's move to another stage, and returns what that changes about the deal."""
    db.execute(
        stage_changes.insert().values(
            deal_id=deal["id"], from_stage=deal["stage"], to_stage=stage, changed_at=datetime.now(UTC)
        )
    )
    changes = {"stage": stage, "probability": STAGES[stage]}
    if stage in CLOSED:
        return changes | {"closed_date": date.today()}
    # With no closed date, the expected one shows again.
    return changes | {"closed_date": None, "last_open_stage": stage}


def make_customer(db: Connection, contact_id: int | None) -> None:
    db.execute(contacts.update().where(contacts.c.id == contact_id).values(status="customer"))


def organization_of(db: Connection, contact_id: int | None) -> int | None:
    return db.scalar(select(contacts.c.organization_id).where(contacts.c.id == contact_id))


def check_closed_date(stage: str, closed_date: date | None) -> None:
    if stage in CLOSED and closed_date is not None and closed_date > date.today():
        raise HTTPException(422, f"The close date of a {stage.lower()} deal can't be in the future.")


@router.get("")
def get_deals():
    with engine.begin() as db:
        return list_deals(db)


@router.get("/{id}")
def get_deal_page(id: int):
    with engine.begin() as db:
        return get_deal(db, id) | {"timeline": timeline(db, deal_id=id)}


@router.post("", status_code=201)
def add_deal(new: NewDeal):
    values = new.model_dump(exclude_unset=True)
    close_date = values.pop("close_date")
    closed = new.stage in CLOSED
    if closed or "probability" not in values:
        values["probability"] = STAGES[new.stage]
    values |= {
        "expected_close_date": close_date,
        "closed_date": close_date if closed else None,
        "last_open_stage": "New" if closed else new.stage,
        "position": 0,
    }
    check_closed_date(new.stage, close_date)
    with engine.begin() as db:
        # Leaving the organization out fills it in. Sending null keeps it empty.
        values.setdefault("organization_id", organization_of(db, new.contact_id))
        id = db.execute(deals.insert().values(values).returning(deals.c.id)).scalar_one()
        put_in_column(db, id, new.stage, 0)
        if new.stage == "Won":
            make_customer(db, new.contact_id)
        return get_deal(db, id)


@router.patch("/{id}")
def edit_deal(id: int, changes: DealChanges):
    sent = changes.model_dump(exclude_unset=True)
    with engine.begin() as db:
        deal = get_deal(db, id)
        stage = sent.pop("stage", deal["stage"])
        moved = stage != deal["stage"]
        values = change_stage(db, deal, stage) if moved else {}

        # Figures sent with a new stage replace the automatic ones.
        if "close_date" in sent:
            values["closed_date" if stage in CLOSED else "expected_close_date"] = sent.pop("close_date")
        if stage in CLOSED:
            sent.pop("probability", None)
        values |= sent
        if sent.get("contact_id") and deal["organization_id"] is None:
            values.setdefault("organization_id", organization_of(db, sent["contact_id"]))

        check_closed_date(stage, values.get("closed_date", deal["closed_date"]))
        if values:
            db.execute(deals.update().where(deals.c.id == id).values(values))
        if moved:
            put_in_column(db, id, stage, 0)
        if moved and stage == "Won":
            make_customer(db, values.get("contact_id", deal["contact_id"]))
        return get_deal(db, id)


@router.post("/{id}/move")
def move_deal(id: int, move: Move):
    """Moves a deal on the board, and returns every deal, so the board shows the order that was saved."""
    with engine.begin() as db:
        deal = get_deal(db, id)
        if move.stage != deal["stage"]:
            db.execute(deals.update().where(deals.c.id == id).values(change_stage(db, deal, move.stage)))
            if move.stage == "Won":
                make_customer(db, deal["contact_id"])
        put_in_column(db, id, move.stage, move.place)
        return list_deals(db)


@router.delete("/{id}", status_code=204)
def delete_deal(id: int):
    with engine.begin() as db:
        get_deal(db, id)
        db.execute(deals.delete().where(deals.c.id == id))
