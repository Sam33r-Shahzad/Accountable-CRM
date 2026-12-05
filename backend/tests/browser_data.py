"""Puts data straight into the database for the browser tests, which is much quicker than adding it through the app.

`python -m backend.tests.browser_data sample`, or `empty`, or `large` for the most the app has to handle.
"""

import sys
from datetime import date, timedelta

from backend.crm import sample_data
from backend.crm.deals import CLOSED, STAGES
from backend.crm.tables import contacts, deals, organizations
from backend.database import engine, metadata


def fill_large(db) -> None:
    """1,000 contacts, 300 organizations and 500 deals."""
    db.execute(organizations.insert(), [{"id": id, "name": f"organizations {id}"} for id in range(1, 301)])
    db.execute(
        contacts.insert(),
        [
            {"id": id, "name": f"contacts {id}", "organization_id": id % 300 + 1, "status": "lead"}
            for id in range(1, 1001)
        ],
    )
    rows = []
    for id in range(1, 501):
        stage = list(STAGES)[id % 6]
        closed = date.today() - timedelta(days=9) if stage in CLOSED else None
        rows.append(
            {
                "id": id,
                "name": f"deals {id}",
                "contact_id": id,
                "organization_id": id % 300 + 1,
                "stage": stage,
                "value_cents": 100_000,
                "probability": STAGES[stage],
                "expected_close_date": date.today() + timedelta(days=9),
                "closed_date": closed,
                "last_open_stage": "New" if closed else stage,
                "position": id,
            }
        )
    db.execute(deals.insert(), rows)


if __name__ == "__main__":
    with engine.begin() as db:
        for table in reversed(metadata.sorted_tables):
            db.execute(table.delete())
        if sys.argv[1] == "sample":
            sample_data.add_sample_data(db)
        if sys.argv[1] == "large":
            fill_large(db)
