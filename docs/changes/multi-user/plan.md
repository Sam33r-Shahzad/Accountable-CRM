# Plan: sign-in, search and a user menu

How `intent.md` is built. Read it first. The work is in order: each step leaves `npm run check` passing.

## What we found

- The Supabase project (`qjqlaxvojppykqcylgsg`) signs its tokens with an asymmetric **ES256** key, published at `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`. So the backend can check a token itself, with the public key, and needs no secret.
- Its `public` schema is empty. The first start creates the tables and adds the sample data there.
- `.env` already names `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `DATABASE_URL`. Their values are still empty.
- Today `backend/main.py` refuses any host but `localhost`, and `backend/database.py` only knows SQLite, so both change.

## Decisions

### How sign-in works

```text
Browser --(email, password)--> Supabase Auth --> access token + refresh token (kept in localStorage)
Browser --(Authorization: Bearer <access token>)--> FastAPI --> checks the signature with Supabase's public key
```

- The browser signs in with `@supabase/auth-js`, using `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, and sends the access token with every `/api` call.
- The backend checks the token's ES256 signature against the JWKS, its expiry, and that its audience is `authenticated`. It takes the user's id (`sub`), email and `user_metadata` from the token. Nothing in the request body or headers names a user.
- Every `/api` route depends on `current_user`, set once on the app's API router, so a new route can't forget it. A missing, expired or invalid token gets `401` with "Sign in to continue."
- The page itself (`index.html` and its scripts) is served signed out. Only the data needs the token.

### Who someone is

- A local `users` table: `id` (Supabase's user id, a UUID string), `name`, `email`. Every write request upserts the signed-in user first, in the same transaction, so their latest name and email are kept and records still show who added them after the user is removed from Supabase.
- The name is `user_metadata.full_name`, else `user_metadata.name`. To set it, edit the user's metadata in Supabase's dashboard (Authentication > Users) or run `update auth.users set raw_user_meta_data = raw_user_meta_data || '{"full_name": "Priya Nair"}' where email = '…'`. Without one, the email is shown.
- Initials: the first letter of the first and last words of the name ("Priya Nair" is PN, "Cher" is C), else the first letter of the email. In `frontend/src/lib/people.ts`, with unit tests.

### Who added and changed each record

- `organizations`, `contacts`, `deals` and `activities` get `created_by` and `updated_by`, and `stage_changes` gets `changed_by`. Each is a nullable link to `users.id`, `ON DELETE SET NULL`. Null means sample data.
- Adding sets both. Every change sets `updated_by`, including the knock-on ones: a won deal making its contact a customer, and marking a follow-up done.
- `stage_changes.changed_by` goes beyond the intent's list. It costs one column, and the timeline shows stage changes beside activities, so leaving them nameless would look like a gap.
- The API returns `created_by_name` and `updated_by_name` (name, else email, else null), joined from `users`. The frontend shows null as "Sample data".
- On screen: each record's page lists **Added by** and **Last changed by** with its details. Each timeline entry and each recent activity on the dashboard shows who added it. Table columns don't change.

### The database

- `backend/database.py` builds the engine from `DATABASE_URL` when it's set, else from `ACCOUNTABLE_DATABASE` (SQLite, for the tests). The SQLite-only parts (the foreign key setting, the one-connection pool) apply only to SQLite. Postgres gets a small pool (5 connections), with `pool_pre_ping` because Supabase's pooler closes idle connections.
- `DATABASE_URL` is Supabase's **session pooler** address (`postgresql+psycopg://…pooler.supabase.com:5432/postgres`). The direct address is IPv6-only, and Render's free plan has no IPv6.
- `UtcDateTime` stays: it's harmless on Postgres, and it keeps times the same on both.
- **Search ignores case the same on both.** SQLite's own `lower()` only folds A to Z, and Postgres's folds every letter. On SQLite, `lower` is replaced by Python's `str.lower` when each connection opens, so "émile" finds "Émile" on both. A test proves it.

### Migrations

- **Alembic**, with migrations in `backend/migrations/`. The first migration creates every table as it is after this change. On start, `backend/main.py` runs `alembic upgrade head`, then adds the sample data if the organizations table is empty and has never had sample data (recorded in a one-row `app_state` table, so deleting every record still doesn't bring it back).
- The unit tests keep using `metadata.create_all`, which is quicker. One test runs every migration on a fresh SQLite file and checks with Alembic's `compare_metadata` that the result matches `tables.py`, so the two can't drift.
- The old local `data/accountable.db` isn't moved or upgraded (out of scope). It's no longer used.

### Search

- `GET /api/search?q=` returns up to 5 organizations, 5 contacts and 5 deals whose name contains `q`, ignoring case, ordered by name. Contacts and deals carry their organization's name, to tell apart people and deals with the same name. `%` and `_` are matched as themselves. An empty `q` returns nothing.
- The box sits at the left of the new top bar, with the placeholder "Search organizations, contacts, deals". Typing opens a dropdown (shadcn `Popover` with the `Command` list, both already in the project) grouped under Organizations, Contacts and Deals. It waits 150 ms after typing stops, shows "Searching…" while loading, and "Nothing matches "…"" when empty. Arrow keys move, Enter or a click opens the record and clears the box, Escape closes it. `/` puts the cursor in the box from anywhere except a text field.
- Search in the tables (in the browser) stays as it is.

### The top bar and the user menu

- A bar above every page's content, on the page background with no border, holding the search box on the left and the user's initials on the right, in a Sea Green circle with Midnight text. It stays at the top of the window while the page scrolls.
- The initials button opens a menu (shadcn `DropdownMenu`, from `radix-ui`, already installed): the name and email at the top, then **Theme** with Light, Dark and System as radio items, then **Sign out**.
- The sidebar loses the Dark mode switch.

### Theme

- `frontend/src/lib/mode.ts` stores `light`, `dark` or `system` under the same key, `accountable-mode`, so a saved `dark` still works. Anything else, or nothing, means light, as today.
- System follows `prefers-color-scheme`, and changes at once when the device's setting changes, without a reload.
- The script in `index.html` handles System too, so a page opened in System on a dark device is dark from the first moment.
- Blocked storage and several tabs behave as today: the choice works until the page is closed, with the same message, and each tab keeps its own choice until it's refreshed.

### Signing in and out, and what can go wrong

- Signed out, every address shows the sign-in screen in place, so after signing in you land on the page you asked for. A centered white panel on the page background: "Accountable", Email, Password, and one main button, **Sign in**.
- Messages: wrong email or password: "That email and password don't match." No connection to Supabase: "Can't reach the sign-in service. Check your internet connection and try again." The email stays filled in. While waiting, the button says "Signing in…" and is disabled.
- auth-js refreshes the access token before it expires. If the API still answers 401 (the session was revoked, or the refresh failed), the app shows the sign-in screen with "Your session has ended. Sign in again." A form being typed in is lost then. That's accepted: it only happens after an hour or more with no connection.
- **Sign out** signs out this browser only (`scope: "local"`), clears the loaded data, and shows the sign-in screen.
- Several tabs: auth-js shares the session between tabs, so signing in or out in one does the same in the others.
- Accountable now needs the internet. With the connection lost, loading data fails with the existing message, which changes to "Accountable isn't responding. Check your internet connection, then try again."

### Tests that never touch Supabase

- **A fake Supabase Auth**, `scripts/fake-auth.mjs`, using only Node.js. It makes an ES256 key when it starts and serves what the app uses: `POST /auth/v1/token?grant_type=password` and `?grant_type=refresh_token`, `GET /auth/v1/user`, `POST /auth/v1/logout` and `GET /auth/v1/.well-known/jwks.json`, with CORS for the app's address. Its two users have made-up passwords in the file: `pat@example.test` named "Pat Tester", and `lee@example.test` with no name, for the email fallback.
- The app's code has no test switch: frontend and backend are the same, only `SUPABASE_URL` points at the fake.
- **`npm run dev -- --test`** starts the fake on its own port, a throwaway SQLite database with the sample data, and the app, and ignores `.env`. It prints the fake users' emails and passwords. The end-to-end tests start the app this way (`e2e/app.ts`), and ui-check asks for it (`.claude/agents/ui-check.md` changes to say so, and to test the menu's theme instead of the sidebar switch).
- The e2e `page` fixture signs in as Pat through the fake before each test and puts the session in localStorage, so tests start signed in. `add` sends the token. `e2e/sign-in.spec.ts` uses the real screen.
- **Backend unit tests** make an ES256 key once per run and give it to `backend/auth.py` in place of fetching the JWKS. `conftest.py` removes `DATABASE_URL` and `SUPABASE_*` from the environment before importing the app, so a filled `.env` or shell can't reach Supabase. The `api` fixture is signed in, and `signed_out_api` isn't.
- `scripts/test.mjs` passes the tests an environment without those three settings too, and the CI job needs no new secrets.

### Running it

- `npm run dev` loads `.env` with Node's own `process.loadEnvFile` and passes the settings to the backend and to Vite. If any of the three is missing or empty, it stops with "Accountable needs SUPABASE_URL and DATABASE_URL in .env. See docs/STATUS.md." (naming the missing ones), before starting anything.
- Vite gets only the two browser settings, by name, through `define` in `frontend/vite.config.ts`. It doesn't use a `SUPABASE_` prefix, which would also expose any secret added later.
- **`npm run build`** builds the frontend into `frontend/dist`. **`npm start`** loads `.env` and runs `uvicorn` the way Render does, on `127.0.0.1:8000`. FastAPI serves `/api`, the files in `frontend/dist`, and `index.html` for every other address so links to records work. Criterion 6 is checked this way.
- `npm run seed` now replaces the data for everyone, so it names the database's host in its question: "This deletes all the data in db.….supabase.com, for everyone, and puts the sample data back. Type yes to continue."

### Render

`render.yaml`, one free web service:

- **build**: `pip install uv && uv sync --frozen && npm ci && npm run build`
- **start**: `uv run --no-sync uvicorn backend.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips '*'`
- **health check**: `/`, which needs no sign-in
- **environment**: `PYTHON_VERSION` 3.12 and `NODE_VERSION` 24 in the file. `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` with `sync: false`, so Render asks for them and the file holds no values. The two browser settings are read at build time, which Render allows.
- The free plan sleeps after 15 minutes without visits, so the first visit after that takes up to a minute. The spec says so.

### Safety checks that change

- The `localhost`-only check goes. Requests from other websites are still refused (the `Origin` must match the host), and `POST` and `PATCH` must still be JSON.
- Locally, both servers still listen only on this computer.

## Dependencies, and why

| Library | Where | Why |
|---|---|---|
| `@supabase/auth-js` | frontend | Signing in, refreshing the token before it expires, and keeping tabs in step. Supabase's own client for its own service, and only its auth part, not all of `supabase-js` |
| `pyjwt[crypto]` | backend | Checking an ES256 signature and fetching and caching the JWKS. The standard library can't check ES256 |
| `psycopg[binary]` | backend | SQLAlchemy's driver for Postgres |
| `alembic` | backend | Migrations for a database the team shares, by SQLAlchemy's own authors. The spec already says changes to tables need a way to upgrade existing data |

## Files

| File | Change |
|---|---|
| `backend/database.py` | Engine from `DATABASE_URL` or SQLite. Unicode `lower` on SQLite |
| `backend/auth.py` | New. `current_user`: checks the token, returns the user. Upserts into `users` on writes |
| `backend/crm/tables.py` | `users`, `app_state`, and the `created_by`, `updated_by` and `changed_by` columns |
| `backend/crm/*.py` | Each write takes the user and sets the columns. Lists and pages return the names |
| `backend/crm/search.py` | New. `GET /api/search` |
| `backend/main.py` | Runs migrations on start, guards every `/api` route, serves `frontend/dist`, new safety middleware |
| `backend/migrations/` | New. Alembic's setup and the first migration |
| `backend/crm/sample_data.py` | Leaves the new columns empty. `reset` and the first start use `app_state` |
| `backend/tests/` | Signed-in fixtures, and new tests below |
| `frontend/src/lib/auth.ts` | New. The auth-js client and the session hook |
| `frontend/src/lib/api.ts` | Sends the token. A 401 signs out |
| `frontend/src/lib/mode.ts` | Light, dark and system |
| `frontend/src/lib/people.ts` | New. Names and initials |
| `frontend/src/components/sign-in.tsx` | New |
| `frontend/src/components/top-bar.tsx`, `search-box.tsx`, `user-menu.tsx` | New |
| `frontend/src/components/ui/dropdown-menu.tsx` | New, from shadcn |
| `frontend/src/components/mode-switch.tsx` | Deleted |
| `frontend/src/main.tsx`, `sidebar.tsx`, `index.html` | Sign-in gate, top bar, no switch, System in the early script |
| Record pages, timeline, dashboard recent activity | Added by and last changed by |
| `scripts/dev.mjs` | Loads `.env`, refuses without it, `--test` mode |
| `scripts/fake-auth.mjs`, `scripts/start.mjs` | New |
| `scripts/seed.mjs`, `scripts/test.mjs` | Names the database. Tests run without the settings |
| `e2e/app.ts`, `e2e/*.spec.ts` | Signed in by default. Dark mode tests move to the menu |
| `render.yaml`, `package.json`, `pyproject.toml` | New service, scripts and dependencies |
| `.claude/agents/ui-check.md` | Start with `npm run dev -- --test`, sign in as Pat, test the menu |
| `docs/spec.md`, `docs/TECH_STACK.md`, `docs/STATUS.md` | Describe the shared, signed-in app. The summary's users and limits change, and the index gains new areas |
| `docs/specs/` | `records.md`, `timeline.md` and `dashboard.md` (who added), `dark-mode.md` (becomes the theme in the menu), `architecture.md` (Supabase, auth, migrations, search API), `running.md` (`.env`, `--test`, build, start, Render), `testing.md`. New `sign-in.md` and `search.md` |

## Steps

1. **Database and migrations.** `database.py` for both databases, Alembic, the new tables and columns, `app_state`. Tests: migrations match `tables.py`; the engine is SQLite in tests.
2. **Backend sign-in.** `auth.py`, the guard on every route, the new middleware. Tests: each route refuses with no token, an expired one, one signed by another key and one for another audience; a valid one works; the user comes from the token even when the body names someone else.
3. **Who added and changed.** Every write sets the columns, every read returns the names. Tests: adding, editing, moving and the knock-on changes each record the right user; sample data has none; a renamed user shows the new name.
4. **Search API.** Tests: part of a name in any case, accented letters, `%` and `_` as themselves, the limit of 5, empty `q`.
5. **Fake auth and test mode.** `fake-auth.mjs`, `dev.mjs --test`, the e2e fixtures. All the existing e2e tests pass signed in.
6. **Frontend sign-in.** Sign-in screen, token on requests, the 401 path, sign out. e2e: signed out every address shows sign-in; wrong password; sign in lands on the page asked for; sign out; signing out in one tab signs out the other.
7. **Top bar, search and menu.** e2e: search finds an organization, a contact and a deal by part of a name in another case, by mouse and by keyboard; the top bar stays put on scrolling.
8. **Theme in the menu.** Move the dark mode tests to the menu, and add: System follows `colorScheme` emulation and its change without a reload; the choice survives a reload.
9. **Added by on screen.** e2e: a record added in the test shows "Pat Tester"; a sample record shows "Sample data"; a record added as Lee shows the email.
10. **Running for real.** `npm run build`, `npm start`, `render.yaml`, the `.env` refusal, `seed` naming the host. By hand: sign in against Supabase on this computer with `npm run dev` and with `npm start`.
11. **Docs.** Spec, tech stack, status, ui-check. Screenshots of the sign-in screen and the open menu in both modes into this folder.

Each unit test stays under a second. Making the test key happens once per run, not per test.

## By hand, before calling it done

- A user is added in Supabase's dashboard, with a `full_name`. Sign in with `npm run dev`, and again with `npm run build && npm start`, against Supabase. Add, edit and move records, and see the name on them.
- Sign in as a second user in another browser, and see the first user's records and name.
- `npm run check` with `.env` filled in and with it empty, with the network turned off, passes both times.
- Deploying to Render is described in `docs/STATUS.md` but needs the user's Render account, so it's done with them, not by Claude.
