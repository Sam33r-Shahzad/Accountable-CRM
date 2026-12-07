# Spec: Architecture: how it fits together, data and API

The servers, the libraries, the tables and the API. Part of the spec: [`docs/spec.md`](../spec.md) is the summary and the index.

## How it fits together

```text
Browser -> Vite (frontend, port 5173) -> /api -> FastAPI (port 8000) -> SQLite (data/accountable.db)
```

There's no sign-in, so both servers accept connections only from this computer, and the API refuses requests from other websites and `POST` or `PATCH` requests that aren't JSON.

| Job | Library |
|---|---|
| Pages and links | React Router |
| Loading and saving data | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit |
| Panels, dialogs and menus | shadcn/ui with Tailwind CSS |
| Fonts | Fontsource |

Code is grouped by business area. The CRM lives in `backend/crm/` and `frontend/src/crm/`, and a later area, such as invoices, gets its own folder beside it. Shared frontend parts in `components/` and `lib/` never import from `crm/`, and neither does `backend/database.py`.

## Data

| Table | Columns |
|---|---|
| `organizations` | id, name, website, industry, notes |
| `contacts` | id, name, email, phone, job_title, organization_id, status |
| `deals` | id, name, organization_id, contact_id, stage, value_cents, probability, expected_close_date, closed_date, last_open_stage, position |
| `activities` | id, type, contact_id or deal_id, description, happened_at, follow_up_date, done |
| `stage_changes` | id, deal_id, from_stage, to_stage, changed_at |

- The app shows one close date: `closed_date` for a won or lost deal, otherwise `expected_close_date`.
- `last_open_stage` starts as the deal's stage (New for one created closed) and follows the stage while it's open. The funnel uses it for lost deals.
- `position` is the deal's place in its column. The server decides each column's order.
- Money is stored in cents, times in UTC, and close and follow-up dates as plain dates. "Today" is the computer's own date.
- Foreign keys are enforced, and apply the deletion rules in `records.md`.
- Each change, with everything that follows from it, is saved in one transaction.
- Tables are created only when the database is new, so any change to them needs a way to upgrade existing data.

## API

| Address | Does |
|---|---|
| `/api/organizations`, `/api/contacts`, `/api/deals` | `GET` lists every record, with linked names and counts. `POST` adds one |
| The same, with `/{id}` | `GET` returns the record with its links and timeline. `PATCH` edits, `DELETE` deletes |
| `POST /api/deals/{id}/move` | Moves a deal to a stage and a place in its column, and returns every deal |
| `POST /api/activities`, and `PATCH` or `DELETE /api/activities/{id}` | Adds, edits, marks done or deletes an activity |
| `GET /api/dashboard` | Every dashboard figure and list |

The backend applies all the rules, so a drag and a form edit behave the same. In a `PATCH` that changes the stage, a probability or close date sent with it replaces the automatic one, except that Won and Lost keep their fixed probabilities. The form always sends the probability and close date it shows. Errors come back in words a form can show. Tables search and sort in the browser, which is fast enough at this size. Website links open only if they start with `http://` or `https://`.
