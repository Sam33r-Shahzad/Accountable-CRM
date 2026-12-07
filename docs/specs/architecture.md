# Spec: Architecture: how it fits together, data and API

The servers, signing in, the libraries, the tables and the API. Part of the spec: [`docs/spec.md`](../spec.md) is the summary and the index.

## How it fits together

```text
Browser --(email, password)--> Supabase Auth --> a session, kept in the browser
Browser --(the session's token)--> /api -> FastAPI -> Postgres on Supabase
```

- **On Render**, one web service: FastAPI serves the built frontend (`frontend/dist`) and the API at one address. Any address that isn't the API gets the page, so a link to a record opens it. **On this computer**, `npm run dev` runs Vite on port 5173, passing `/api` to FastAPI on port 8000, and both listen only to this computer.
- **Signing in** is Supabase Auth, with an email and password. The browser holds only the publishable key. Every `/api` route checks the token that comes with the request: its ES256 signature against Supabase's public keys (fetched when first needed and kept for an hour), its expiry, that it's for signed-in users and that it comes from this project. The user is taken from the token, never from anything else in the request. A missing or bad token gets `401` "Sign in to continue." If Supabase's keys can't be fetched, the API answers `503` "Can't check your sign-in right now. Try again in a moment."
- The page itself, its files and the sign-in screen need no sign-in. FastAPI's own `/docs` pages are turned off.
- The API refuses requests from other websites (an `Origin` that isn't the address the request came to) and `POST` or `PATCH` requests that aren't JSON.
- The settings are `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, in `.env` on this computer and entered in Render's dashboard there. Only the last two reach the browser, built into the page by name.

| Job | Library |
|---|---|
| Pages and links | React Router |
| Loading and saving data | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit |
| Panels, dialogs and menus | shadcn/ui with Tailwind CSS |
| Fonts | Fontsource |
| Signing in, in the browser | `@supabase/auth-js` |
| Checking tokens | PyJWT |
| The database | SQLAlchemy Core, with psycopg for Postgres |
| Migrations | Alembic, in `backend/migrations/` |

Code is grouped by business area. The CRM lives in `backend/crm/` and `frontend/src/crm/`, and a later area, such as invoices, gets its own folder beside it. Shared frontend parts in `components/` and `lib/` never import from `crm/`, and neither do `backend/database.py` and `backend/auth.py`.

## Data

| Table | Columns |
|---|---|
| `users` | id (Supabase's id for the user), name, email |
| `organizations` | id, name, website, industry, notes, created_by, updated_by |
| `contacts` | id, name, email, phone, job_title, organization_id, status, created_by, updated_by |
| `deals` | id, name, organization_id, contact_id, stage, value_cents, probability, expected_close_date, closed_date, last_open_stage, position, created_by, updated_by |
| `activities` | id, type, contact_id or deal_id, description, happened_at, follow_up_date, done, created_by, updated_by |
| `stage_changes` | id, deal_id, from_stage, to_stage, changed_at, changed_by |

- The data is in Postgres on Supabase, used through SQLAlchemy Core with no raw SQL. The tests use SQLite files of their own, and so does `npm run dev -- --test`. A test database always wins over `DATABASE_URL`, so a test can't reach Supabase. With neither, the backend stops and says `DATABASE_URL` is needed.
- `users` keeps everyone who has changed something, with the name and email Supabase last gave for them, updated each time they change something. So a person's name stays on what they did, even after they're removed from Supabase. The name is `full_name` from their user metadata in Supabase, else `name`, else none, and the app then shows the email.
- `created_by`, `updated_by` and `changed_by` link to `users`, and are empty for the sample data. Deleting a user empties them.
- A migration turns row level security on, with no policies, for every table, `alembic_version` included, so the publishable key can't read or change them through Supabase's own API. Only the backend, with `DATABASE_URL`, can, as the tables' owner. On SQLite the migration does nothing.

- The app shows one close date: `closed_date` for a won or lost deal, otherwise `expected_close_date`.
- `last_open_stage` starts as the deal's stage (New for one created closed) and follows the stage while it's open. The funnel uses it for lost deals.
- `position` is the deal's place in its column. The server decides each column's order.
- Money is stored in cents, times in UTC, and close and follow-up dates as plain dates. "Today" is the computer's own date.
- Foreign keys are enforced, and apply the deletion rules in `records.md`.
- Each change, with everything that follows from it, is saved in one transaction.
- Moves on the pipeline take turns, so two people moving cards at once can't give two cards the same place. Other edits don't wait: the last one saved wins.
- **Migrations.** Each start brings the tables up to date with Alembic before answering anything, in one transaction with adding the sample data to a new database. Every change to the tables is a new migration in `backend/migrations/versions/`, and a test checks the migrations build exactly what `backend/crm/tables.py` and `backend/auth.py` describe. Make one with `uv run alembic revision --autogenerate -m "..."`, then read it.

## API

| Address | Does |
|---|---|
| `/api/organizations`, `/api/contacts`, `/api/deals` | `GET` lists every record, with linked names and counts. `POST` adds one |
| The same, with `/{id}` | `GET` returns the record with its links and timeline. `PATCH` edits, `DELETE` deletes |
| `POST /api/deals/{id}/move` | Moves a deal to a stage and a place in its column, and returns every deal |
| `POST /api/activities`, and `PATCH` or `DELETE /api/activities/{id}` | Adds, edits, marks done or deletes an activity |
| `GET /api/dashboard` | Every dashboard figure and list |
| `GET /api/search?q=` | Organizations, contacts and deals whose name contains `q`, ignoring case. See `search.md` |

Every record and activity comes with `created_by_name` and `updated_by_name`, and every timeline entry with `by_name`: who added the activity or made the stage change. Each is the person's name, else their email, else empty for the sample data. Who added or changed something can't be sent: it comes from the token.

The backend applies all the rules, so a drag and a form edit behave the same. In a `PATCH` that changes the stage, a probability or close date sent with it replaces the automatic one, except that Won and Lost keep their fixed probabilities. The form always sends the probability and close date it shows. Errors come back in words a form can show. Tables search and sort in the browser, which is fast enough at this size. Website links open only if they start with `http://` or `https://`.
