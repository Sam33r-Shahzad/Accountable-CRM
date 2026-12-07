"""Realistic sample data, dated relative to today.

`python -m backend.crm.sample_data` replaces all the data with it. `npm run seed` asks first, then runs that.
"""

import itertools
import random
from datetime import date, datetime, time, timedelta

from sqlalchemy import Connection, func, inspect, select

from backend.auth import users
from backend.crm.deals import CLOSED, STAGES
from backend.crm.tables import activities, contacts, deals, organizations, stage_changes
from backend.database import engine, metadata, migrate

# Name, industry, website, then the deals we've had with them.
ORGANIZATIONS = [
    ("Harborview Clinic", "Healthcare", "harborview-clinic", ["Clinic reception desks", "Waiting room seating", "Exam room storage", "Pharmacy shelving"]),
    ("Northwind Logistics", "Logistics", "northwind-logistics", ["Warehouse lighting upgrade", "Loading bay doors", "Pallet racking", "Forklift charging points"]),
    ("Bright Path Schools", "Education", "brightpath-schools", ["Science lab benches", "Library shelving", "Classroom furniture", "Assembly hall seating"]),
    ("Copper Kettle Cafes", "Hospitality", "copperkettle-cafes", ["Counter refit, Elm Street", "Outdoor seating", "Kitchen ventilation", "Counter refit, Mill Lane"]),
    ("Summit Legal Partners", "Professional services", "summit-legal", ["Office refit", "Meeting room acoustics", "Secure file storage", "Reception refresh"]),
    ("Fernwood Foods", "Manufacturing", "fernwood-foods", ["Cold storage installation", "Packing line benches", "Annual supply contract", "Staff canteen refit"]),
    ("Lakeside Hotels", "Hospitality", "lakeside-hotels", ["Lobby furniture", "Conference suite fit-out", "Bedroom desks, phase 1", "Bedroom desks, phase 2"]),
    ("Redbrick Property Group", "Real estate", "redbrick-property", ["Show apartment furniture", "Coworking floor fit-out", "Lobby lighting", "Bike storage"]),
    ("Orchard Dental", "Healthcare", "orchard-dental", ["Treatment room cabinets", "Second site fit-out", "Sterile storage"]),
    ("Vantage Software", "Technology", "vantage-software", ["Standing desks", "Phone booths", "Server room cooling", "Hybrid meeting rooms"]),
    ("Pinecrest Furniture", "Retail", "pinecrest-furniture", ["Showroom lighting", "Stockroom racking", "Checkout counters"]),
    ("Tidewater Marine", "Manufacturing", "tidewater-marine", ["Workshop benches", "Parts store racking", "Fleet maintenance plan"]),
    ("Greenfield Council", "Public sector", "greenfield-council", ["Town hall seating", "Community center refit", "Records room shelving"]),
    ("Atlas Fitness", "Leisure", "atlas-fitness", ["Changing room lockers", "Reception desk", "Studio flooring"]),
    ("Juniper & Vale", "Retail", "juniper-vale", ["Window display units", "Flagship store fit-out", "Fitting rooms"]),
    ("Cobalt Engineering", "Manufacturing", "cobalt-engineering", ["Tool storage", "Test lab benches", "Factory floor lighting"]),
    ("Meridian Insurance", "Finance", "meridian-insurance", ["Call center desks", "Executive floor refit", "Breakout areas"]),
    ("Hollow Oak Brewery", "Manufacturing", "hollowoak-brewery", ["Taproom furniture", "Bottling line platform", "Barrel racking"]),
    ("Sterling Accountants", "Professional services", "sterling-accountants", ["Client meeting rooms", "Archive shelving", "Desk replacement"]),
    ("Riverside Arts Trust", "Nonprofit", "riverside-arts", ["Gallery benches", "Box office counter", "Rehearsal room storage"]),
    ("Quickstep Couriers", "Logistics", "quickstep-couriers", ["Sorting tables", "Depot lighting", "Driver lounge"]),
    ("Beacon Pharmacy", "Retail", "beacon-pharmacy", ["Dispensary counters", "Prescription storage"]),
    ("Willow Grove Care", "Healthcare", "willowgrove-care", ["Day room furniture", "Garden seating"]),
    ("Ironbridge Construction", "Construction", "ironbridge-construction", ["Site office furniture", "Tool crib fit-out"]),
    ("Clearwater Labs", "Technology", "clearwater-labs", ["Clean room storage", "Lab bench upgrade"]),
]  # fmt: skip

PEOPLE = """
Priya Nair, Tom Becker, Lena Fischer, Marcus Reid, Sofia Alvarez, Daniel Osei, Hannah Lindqvist, Omar Haddad,
Grace Whitfield, Kenji Watanabe, Amara Obi, Lucas Moreau, Nina Petrova, Ethan Caldwell, Mei Lin Chen, Rafael Costa,
Isla Campbell, Jonas Weber, Fatima Rahman, Callum Price, Elena Rossi, Samuel Adeyemi, Chloe Martin, Viktor Novak,
Aisha Khan, Ben Hartley, Yuki Tanaka, Diego Ramirez, Freya Olsen, Nathan Brooks, Leila Farouk, Owen Gallagher,
Camille Dubois, Arjun Mehta, Zoe Papadakis, Henry Walsh, Ingrid Solberg, Malik Johnson, Teresa Silva, Adam Kowalski,
Ruth Abrams, Hugo Lambert, Naomi Clarke, Stefan Ilic, Bianca Moretti, Josh Turner, Parisa Azadi, Will Pemberton,
Maya Goldberg, Felix Braun, Esther Mwangi, Liam Doyle, Anya Volkova, Carlos Vega, Joanna Frost, Theo Andersen,
Ravi Pillai, Kate Sommers, Emil Larsen, Dana Whitaker
"""

JOB_TITLES = [
    "Operations Director",
    "Office Manager",
    "Head of Procurement",
    "Facilities Manager",
    "Managing Director",
    "Finance Director",
    "Project Manager",
    "Purchasing Manager",
]

# Deals won in each of the last 12 months, oldest first, and their average value.
WON = [(2, 10_500), (3, 11_000), (3, 10_000), (2, 13_000), (4, 12_000), (3, 13_000)]
WON += [(4, 13_000), (3, 14_000), (5, 12_500), (4, 14_000), (5, 14_500), (2, 12_500)]
OPEN = ["New"] * 8 + ["Qualified"] * 7 + ["Proposal"] * 6 + ["Negotiation"] * 5
LOST = ["New"] * 3 + ["Qualified"] * 4 + ["Proposal"] * 4 + ["Negotiation"] * 3

HISTORY = [
    ("call", "Talked through what they need and when"),
    ("email", "Sent the brochure and two customer references"),
    ("note", "Prefers a single supplier for the whole job"),
    ("call", "Walked through the pricing line by line"),
    ("email", "Sent the revised quote"),
    ("note", "Budget is approved for this financial year"),
    ("call", "Agreed the delivery window"),
    ("email", "Shared the drawings for sign-off"),
    ("note", "Site visit went well. Access is through the side entrance"),
    ("call", "Answered questions about the warranty"),
    ("email", "Sent the contract for signature"),
    ("note", "Comparing us with one other supplier"),
]

# Days from today, the type, and what needs doing.
FOLLOW_UPS = [
    (-4, "email", "Send the revised quote"),
    (-3, "call", "Call back about the delivery schedule"),
    (-1, "email", "Ask for the signed contract"),
    (0, "email", "Email two customer references"),
    (0, "call", "Confirm the site visit time"),
    (3, "call", "Go through the terms with their finance team"),
    (4, "call", "Check in after the demo"),
    (6, "email", "Send pricing for two more sites"),
    (11, "call", "Discuss renewal terms"),
]


def add_sample_data(db: Connection) -> None:
    pick = random.Random(7)  # the same data every time, apart from its dates
    today, now = date.today(), datetime.now().astimezone()

    def during(day: date) -> datetime:
        """A time in office hours on that day, but never later than now."""
        at = datetime.combine(day, time(pick.randint(9, 16), pick.randint(0, 59))).astimezone()
        return min(at, now - timedelta(minutes=pick.randint(5, 50)))

    db.execute(
        organizations.insert(),
        [
            {"id": id, "name": name, "industry": industry, "website": f"https://{site}.example", "notes": ""}
            for id, (name, industry, site, _) in enumerate(ORGANIZATIONS, 1)
        ],
    )

    people = []
    for id, name in enumerate(PEOPLE.replace("\n", " ").split(","), 1):
        organization_id = (id - 1) % len(ORGANIZATIONS) + 1
        site = ORGANIZATIONS[organization_id - 1][2]
        people.append(
            {
                "id": id,
                "name": name.strip(),
                "email": f"{name.split()[0].lower()}@{site}.example",
                "phone": f"({pick.choice([212, 312, 415, 617])}) 555-01{id:02}",
                "job_title": pick.choice(JOB_TITLES),
                "organization_id": organization_id,
                "status": "lead",
            }
        )

    # Each deal's stage, when it closed or should close, its value, and the last open stage it was in.
    plans = []
    for months_ago, (count, average) in zip(range(11, -1, -1), WON):
        month = (today.replace(day=15) - timedelta(days=round(months_ago * 30.4))).replace(day=1)
        last_day = today.day if months_ago == 0 else 28
        for _ in range(count):
            worth = average * pick.uniform(0.6, 1.4)
            plans.append(("Won", month.replace(day=pick.randint(1, last_day)), worth, "Negotiation"))
    for stage in LOST:
        plans.append(("Lost", today - timedelta(days=pick.randint(3, 320)), pick.uniform(4_000, 18_000), stage))
    for number, stage in enumerate(OPEN):
        days = -pick.randint(2, 12) if number % 6 == 5 else pick.randint(6, 100)  # a few are late
        plans.append((stage, today + timedelta(days=days), pick.uniform(5_000, 20_000), stage))

    # Closed deals go to the organizations we've known longest, so some are still only leads.
    names = [(id, name) for id, row in enumerate(ORGANIZATIONS, 1) for name in row[3]]
    closed = [plan for plan in plans if plan[0] in CLOSED]
    still_open = [plan for plan in plans if plan[0] not in CLOSED]
    pick.shuffle(closed)

    deal_rows, moves, logged = [], [], []
    for id, ((organization_id, name), plan) in enumerate(zip(names, closed + still_open, strict=True), 1):
        stage, close_date, value, last_open_stage = plan
        contact = pick.choice([person for person in people if person["organization_id"] == organization_id])
        if stage == "Won":
            contact["status"] = "customer"
        elif stage not in ("New", "Lost") and contact["status"] == "lead":
            contact["status"] = "qualified"
        deal_rows.append(
            {
                "id": id,
                "name": name,
                "organization_id": organization_id,
                "contact_id": contact["id"],
                "stage": stage,
                "value_cents": round(value / 250) * 250_00,
                "probability": STAGES[stage],
                "expected_close_date": close_date,
                "closed_date": close_date if stage in CLOSED else None,
                "last_open_stage": last_open_stage,
                "position": abs((close_date - today).days),  # latest closed first, or soonest to close
            }
        )

        # Work backwards from the latest move, about a week or two between each.
        path = list(STAGES)[: list(STAGES).index(last_open_stage) + 1]
        path += [stage] if stage in CLOSED else []
        day = close_date if stage in CLOSED else today - timedelta(days=pick.randint(0, 20))
        for from_stage, to_stage in reversed(list(itertools.pairwise(path))):
            moves.append({"deal_id": id, "from_stage": from_stage, "to_stage": to_stage, "changed_at": during(day)})
            day -= timedelta(days=pick.randint(4, 14))
        if len(path) == 1:
            day -= timedelta(days=12)
        for type, description in pick.sample(HISTORY, pick.randint(1, 3)):
            on = {"contact_id": contact["id"]} if pick.random() < 0.3 else {"deal_id": id}
            logged.append(on | {"type": type, "description": description, "happened_at": during(day)})
            day += timedelta(days=pick.randint(1, 5))
            day = min(day, today)

    open_deals = [deal for deal in deal_rows if deal["stage"] in ("Qualified", "Proposal", "Negotiation")]
    for number, ((days, type, description), deal) in enumerate(zip(FOLLOW_UPS, pick.sample(open_deals, 9))):
        on = {"contact_id": deal["contact_id"]} if number % 2 else {"deal_id": deal["id"]}
        happened_at = during(today - timedelta(days=5 + number))
        follow_up_date = today + timedelta(days=days)
        logged.append(
            on
            | {"type": type, "description": description, "happened_at": happened_at, "follow_up_date": follow_up_date}
        )

    # The last few days are busy, so the dashboard has recent activity of every type.
    for days, (type, description), deal in zip((0, 0, 1, 1, 2), pick.sample(HISTORY, 5), pick.sample(open_deals, 5)):
        happened_at = during(today - timedelta(days=days))
        logged.append({"deal_id": deal["id"], "type": type, "description": description, "happened_at": happened_at})

    empty = {"contact_id": None, "deal_id": None, "follow_up_date": None, "done": False}
    db.execute(contacts.insert(), people)
    db.execute(deals.insert(), deal_rows)
    db.execute(stage_changes.insert(), moves)
    db.execute(activities.insert(), [empty | row for row in logged])
    move_id_counters_on(db)


def move_id_counters_on(db: Connection) -> None:
    """The sample data chooses its own ids. Postgres counts ids separately, so its counters are moved past them."""
    if db.dialect.name != "postgresql":
        return
    for table in (organizations, contacts, deals):
        highest = select(func.max(table.c.id)).scalar_subquery()
        db.execute(select(func.setval(func.pg_get_serial_sequence(table.name, "id"), highest)))


def prepare_database() -> None:
    """Brings the tables up to date, and adds the sample data to a new database.

    Both happen in one transaction, so a failed first start leaves nothing half made.
    """
    with engine.begin() as db:
        new = not inspect(db).has_table("organizations")
        migrate(db)
        if new:
            add_sample_data(db)


def reset() -> None:
    """Replaces the data, and never deletes the database, so it works while the app is running.

    People are kept, so whoever signs in next is still known.
    """
    with engine.begin() as db:
        migrate(db)
        for table in reversed(metadata.sorted_tables):
            if table is not users:
                db.execute(table.delete())
        add_sample_data(db)


if __name__ == "__main__":
    reset()
