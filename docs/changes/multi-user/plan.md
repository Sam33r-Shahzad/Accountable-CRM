# Plan: sign-in, search and a user menu

How `intent.md` is built. Read it first, with `docs/spec.md` and the area files named below.

What we know about the Supabase project (`qjqlaxvojppykqcylgsg`): it signs tokens with an **ES256** key, published at `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`, so the backend checks tokens with the public key and needs no secret. Its `public` schema is empty.

## Files that change

Each file belongs to exactly one part, so each part can go to a different agent. The **Shell** part owns the few files that connect the others (`backend/main.py`, `frontend/src/main.tsx`, the top bar and the spec's index). One agent builds it through all three phases, wiring in each part as it lands.

### Phase 1: sign-in and the database

**Part 1. Database**

| File | Change |
|---|---|
| `pyproject.toml`, `uv.lock` | Adds `psycopg[binary]` (Postgres driver), `alembic` (migrations for a shared database) and `pyjwt[crypto]` (ES256 checks, for part 2). All three Python dependencies are here so only one part edits the lock file |
| `backend/database.py` | Engine from `DATABASE_URL` (Supabase's session pooler, which works over IPv4), else SQLite from `ACCOUNTABLE_DATABASE`. Postgres gets a pool of 5 with `pool_pre_ping`. SQLite keeps its foreign key setting and one connection, and its `lower` is replaced with Python's `str.lower`, so ignoring case works the same on both, accented letters included. `migrate()` runs Alembic to the latest version |
| `backend/crm/tables.py` | New `users` (id from Supabase, name, email) and `app_state` (whether the sample data has been added). `created_by` and `updated_by` on organizations, contacts, deals and activities, and `changed_by` on stage changes, each a nullable link to `users`, `ON DELETE SET NULL`. Null means sample data |
| `alembic.ini`, `backend/migrations/` | New. Alembic's setup, and the first migration, which creates every table as it now is |
| `backend/crm/sample_data.py` | Adds the sample data on first start only, using `app_state`, so deleting every record still doesn't bring it back. Leaves the new columns empty |
| `backend/tests/browser_data.py` | Fills the test database the same way |
| `backend/tests/test_database.py`, `test_migrations.py` | New. See Proof |
| `backend/tests/test_sample_data.py` | Sample data has no authors, and is added once |
| `docs/specs/architecture.md` | The databases, the new tables and columns, migrations |

**Part 2. Sign-in**

| File | Change |
|---|---|
| `backend/auth.py` | New. `User(id, name, email)`. `current_user` reads the `Authorization: Bearer` token, checks its ES256 signature against the JWKS (fetched once and cached), its expiry and its `authenticated` audience, and returns the user. Otherwise it refuses with `401` "Sign in to continue." The name is `user_metadata.full_name`, else `user_metadata.name`, else empty. `remember(db, user)` upserts the user into `users` |
| `backend/tests/conftest.py` | Removes `DATABASE_URL` and `SUPABASE_*` from the environment before the app is imported. Makes one ES256 key per run and gives it to `auth.py` in place of the JWKS. The `api` fixture is signed in as Pat, `api_as(user)` signs in as anyone, and `signed_out_api` sends no token |
| `backend/tests/test_auth.py` | New |
| `frontend/package.json`, `package-lock.json` | Adds `@supabase/auth-js`: Supabase's own sign-in client, without the rest of `supabase-js`. It refreshes the token before it expires and keeps tabs in step |
| `frontend/vite.config.ts` | Passes `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` to the browser by name, through `define`. Not a `SUPABASE_` prefix, which would also expose any secret added later |
| `frontend/src/lib/auth.ts`, `auth.test.ts` | New. The auth-js client, kept under the key `accountable-session`. `useUser()`, `signIn()` and `signOut()` (this browser only), and the words for each sign-in failure |
| `frontend/src/lib/api.ts`, `api.test.ts` | Sends the token with every request. A `401` signs out with "Your session has ended. Sign in again." The no-connection message mentions the internet connection |
| `frontend/src/components/sign-in.tsx` | New. `SignedIn` shows its children when signed in, otherwise the sign-in screen in place, so the address is kept. A centered panel with "Accountable", Email, Password and **Sign in**. It says "Signing in…" while waiting, and keeps the email after an error |
| `e2e/sign-in.spec.ts` | New |
| `docs/specs/sign-in.md` | New area: signing in, sessions, tabs, what fails and how |

**Part 3. Record authors**

| File | Change |
|---|---|
| `backend/crm/organizations.py`, `contacts.py`, `deals.py`, `activities.py` | Each write takes `current_user`, calls `remember`, and sets `created_by` and `updated_by`, including the knock-on changes: a won deal making its contact a customer, and marking a follow-up done. Reads return `created_by_name` and `updated_by_name`. A deal's move locks its stage's rows (`with_for_update`, ignored by SQLite), because Postgres, unlike the one SQLite connection, lets two people move cards at once |
| `backend/crm/dashboard.py` | Recent activity returns who added each entry |
| `backend/tests/test_authors.py` | New |
| `frontend/src/crm/api.ts` | The new fields on each type |
| `frontend/src/lib/people.ts`, `people.test.ts` | New. A person's name, else their email, else "Sample data". Initials: the first letters of the name's first and last words, else the email's first letter |
| `frontend/src/crm/organizations/organization-page.tsx`, `contacts/contact-page.tsx`, `deals/deal-page.tsx` | **Added by** and **Last changed by** with the details |
| `frontend/src/crm/activities/timeline.tsx`, `dashboard/dashboard-page.tsx` | Who added each entry, in the timeline and in recent activity |
| `e2e/authors.spec.ts` | New |
| `docs/specs/records.md`, `deals.md`, `timeline.md`, `dashboard.md` | Who added and changed each record, the knock-on changes, two people at once |

**Part 4. Test harness**

| File | Change |
|---|---|
| `scripts/fake-auth.mjs` | New, Node.js only. A stand-in for Supabase Auth: it makes an ES256 key on start and answers `token` (password and refresh), `user`, `logout` and the JWKS, with CORS for the app's address. Two users with made-up passwords: `pat@example.test`, named "Pat Tester", and `lee@example.test`, with no name. Exports `startFakeAuth()` |
| `e2e/app.ts` | Starts the app with `--test`. The `page` fixture signs in as Pat through the fake and puts the session in localStorage, so tests start signed in. `signedOutPage` and `pageAs(user)` for the rest. `add` sends the token. Requests to the fake count as this computer |
| `scripts/test.mjs` | Runs every suite without `DATABASE_URL` and `SUPABASE_*` |
| `.claude/agents/ui-check.md` | Ask for `npm run dev -- --test`, sign in as Pat, test the theme in the user menu |

**Part 5. Running and deploying**

| File | Change |
|---|---|
| `scripts/dev.mjs` | Loads `.env` with Node's `process.loadEnvFile`. If a setting is missing or empty, stops before starting anything and names it. `--test` ignores `.env`, starts the fake on its own port and a throwaway SQLite database, and prints the fake users' emails and passwords |
| `scripts/start.mjs` | New. Loads `.env` and runs `uvicorn` as Render does, on `127.0.0.1:8000` |
| `scripts/seed.mjs` | Names the database's host in its question, since it replaces everyone's data |
| `package.json` | Scripts `build` (the frontend into `frontend/dist`) and `start` |
| `render.yaml` | New. One free web service. Build: `pip install uv && uv sync --frozen --no-dev && npm ci && npm run build`. Start: `uv run --no-sync uvicorn backend.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips '*'`. Health check `/`. `PYTHON_VERSION` and `NODE_VERSION` in the file, and the three settings with `sync: false`, so Render asks for them |
| `docs/specs/running.md` | `.env`, `--test`, build and start, Render, the free plan's sleep |

**Shell, phase 1**

| File | Change |
|---|---|
| `backend/main.py` | Runs `migrate()` and the sample data on start. One API router holds every area, with `current_user` on it, so no route can forget it. The `localhost`-only check goes. Other websites' requests and non-JSON `POST` and `PATCH` are still refused. Serves `frontend/dist`, with `index.html` for every non-API address |
| `backend/tests/test_other_websites.py` | Renamed `test_app.py`. Covers the guard on every route and the built frontend |
| `frontend/src/main.tsx` | Wraps the app in `SignedIn` |
| `docs/spec.md` | The summary: a small team on the web, signing in, needing the internet. The index gains `sign-in.md` |
| `docs/specs/look.md` | The sign-in screen |
| `docs/specs/testing.md`, `docs/TECH_STACK.md`, `docs/STATUS.md` | Supabase, Render, the fake, and how to run it |

### Phase 2: search

**Part 6. Search**

| File | Change |
|---|---|
| `backend/crm/search.py`, `backend/tests/test_search.py` | New. `GET /api/search?q=` returns `{organizations, contacts, deals}`, up to 5 each, whose name contains `q` in any case, ordered by name. Contacts and deals carry their organization's name. `%` and `_` match themselves, and an empty `q` returns nothing |
| `frontend/src/crm/search/search.ts`, `search.test.ts` | New. Loads results 150 ms after typing stops |
| `frontend/src/crm/search/search-box.tsx` | New. "Search organizations, contacts, deals". A dropdown, using the `Popover` and `Command` already in the project, grouped under Organizations, Contacts and Deals, with "Searching…" and "Nothing matches". Arrow keys move, Enter or a click opens the record and clears the box, Escape closes it. `/` jumps to the box from outside a text field |
| `e2e/search.spec.ts` | New |
| `docs/specs/search.md` | New area |

**Shell, phase 2**

| File | Change |
|---|---|
| `frontend/src/components/top-bar.tsx` | New. A bar above every page's content, on the page background, that stays at the top while the page scrolls. It takes the search box and the menu as props, because `components/` never imports from `crm/` |
| `backend/main.py`, `frontend/src/main.tsx`, `docs/spec.md`, `docs/specs/look.md` | Adds the search router, the top bar with the search box, `search.md` to the index, and the top bar to the layout |

### Phase 3: the user menu

**Part 7. User menu and theme**

| File | Change |
|---|---|
| `frontend/src/components/ui/dropdown-menu.tsx` | New, from shadcn, on the `radix-ui` already installed |
| `frontend/src/components/user-menu.tsx` | New. The initials in a Sea Green circle with Midnight text. The menu holds the name and email, **Theme** with Light, Dark and System, and **Sign out** |
| `frontend/src/lib/mode.ts`, `mode.test.ts` | `light`, `dark` or `system`, under the same key, so a saved `dark` still works. System follows `prefers-color-scheme` and changes when the device does |
| `frontend/index.html` | The early script handles System, so there's no flash |
| `frontend/src/components/sidebar.tsx`, `mode-switch.tsx` | The switch goes, and its file is deleted |
| `frontend/src/styles.css` | Only if the menu needs a token that doesn't exist yet |
| `e2e/dark-mode.spec.ts` | Replaced by `theme.spec.ts`, which uses the menu |
| `e2e/user-menu.spec.ts` | New |
| `docs/specs/dark-mode.md` | Renamed `theme.md`: the three choices in the menu |

**Shell, phase 3**

| File | Change |
|---|---|
| `frontend/src/main.tsx`, `docs/spec.md`, `docs/specs/testing.md`, `docs/STATUS.md` | Adds the menu to the top bar, `theme.md` to the index, and the remaining tests and status |

## Order of work

**Before any part starts**, the Shell agent records these contracts in this file, so parts can build against them at the same time:

- `backend/auth.py`: `User(id, name, email)`, `current_user`, `remember(db, user)`.
- The table and column names in part 1, and the API fields `created_by_name`, `updated_by_name` and `changed_by_name`.
- `GET /api/search?q=` and the shape it returns.
- The fake's users and passwords, its port, and `startFakeAuth()`.
- `frontend/src/lib/auth.ts`: `useUser()`, `signIn()`, `signOut()`. `TopBar({ search, menu })`.

**Phase 1: sign-in and the database.**

1. Part 1 (Database) first, since everything reads its tables.
2. Then parts 2 (Sign-in), 4 (Test harness) and 5 (Running) in parallel.
3. Then part 3 (Record authors), which needs `current_user` and the new columns.
4. Then the Shell wires it together.

The phase is done when every page and every API route needs signing in, records show who added them, the existing tests all pass signed in, and you can sign in against Supabase with `npm run dev` and `npm start`. There's no sign-out button until phase 3. Signing out is tested through `signOut()` until then.

**Phase 2: search.** Part 6, then the Shell adds the top bar and the search box. Done when search finds every kind of record from any page.

**Phase 3: the user menu.** Part 7, then the Shell adds the menu to the top bar and finishes the docs. Done when `npm run check` passes and every item in Proof holds.

At the end of each phase: run `npm run check`, run ui-check against `npm run dev -- --test`, and update `docs/STATUS.md`.

### What changed while building

One agent built every part, in the order above, so the contracts were used as written. These departures were found along the way:

- **No `alembic.ini`.** Alembic's settings are under `[tool.alembic]` in `pyproject.toml`, which part 1 already owns. One file fewer.
- **No `app_state` table.** A new database is one with no `organizations` table before migrating, and then the sample data is added in the same transaction. Same behavior, one table fewer.
- **`users` is defined in `backend/auth.py`**, not `tables.py`. People aren't part of the CRM, and `auth.py` is what keeps them.
- **Board moves take turns with a Postgres advisory lock**, not `with_for_update`. Row locks miss a card that joins a column mid-move, so two moves could still give two cards the same place.
- **Moving a card within its column doesn't count as changing the deal.** It only arranges the board, and would otherwise put someone's name on every reorder.
- **Timeline entries carry `by_name`**: who added the activity or made the stage change. One field serves both kinds.
- **A test database wins over `DATABASE_URL`, and the backend stops with neither.** A test could otherwise reach Supabase from a shell that has `DATABASE_URL` set, and a missing setting would otherwise quietly make a local file.
- **FastAPI's `/docs` pages are off.** They would show the API to anyone, signed out, and the spec doesn't describe them.
- **The search dropdown is drawn under the box inside the same `Command`**, not in a `Popover`, so typing and the arrow keys stay in one place.
- **With storage blocked, signing in lasts until a reload**, because auth-js then keeps the session in memory. The theme behaves the same way.
- **`npm run build` refuses without the two browser settings**, rather than build a page that can't sign in.
- **A new spec area, `docs/specs/user-menu.md`**, as the menu is its own part of the screen.
- **`mode.ts` keeps each tab's choice, and `main.tsx` follows the device once at the start**, so System keeps following even on the sign-in screen, where the menu isn't shown.
- **The sign-out tests are in phase 3**, with the menu, as there's no way to sign out before it.
- **New test helpers:** `backend/tests/tokens.py`, the test key and tokens, kept out of `conftest.py`, which would otherwise be imported twice with two keys; and `scripts/fake-auth.d.mts`, types for the end-to-end tests.
- **`frontend/dist/` makes gitleaks fail**, because the built page holds the publishable key on purpose. Adding it to `.gitleaks.toml`'s allowlist is the user's decision, so for now the build is deleted after use.
- **Render's build uses `uv sync --frozen --no-dev`**, not `uv sync --frozen`. The server only needs the app's own dependencies, not pytest, ruff and ty, so the build is smaller and faster.
- **A second migration, `0002_row_level_security.py`, turns row level security on for every table on Postgres.** The spec said it was on, but nothing in the code did it: the project only had it from a trigger Supabase set up before Accountable. A fresh project would have shown every row, emails included, to anyone with the publishable key. `test_migrations.py` checks every table is in its list. It uses `op.execute`, the one place with SQL written out, as SQLAlchemy has no operation for it.

## Risks

| Risk | What we do |
|---|---|
| The fake sign-in drifts from what Supabase really does, so the tests pass and the real sign-in fails | The fake answers only the endpoints auth-js calls, in Supabase's documented shapes. auth-js is pinned to an exact version. Each phase ends with a sign-in by hand against Supabase |
| Tests reach Supabase from a filled `.env` or shell | `conftest.py` and `scripts/test.mjs` remove the settings, and `dev.mjs --test` ignores `.env`. A unit test fails if the engine isn't SQLite. Checked with the network off |
| Two people at once. SQLite's single connection made requests take turns, and Postgres doesn't | Moves lock the rows they reorder. Other edits: the last save wins, which the spec says |
| SQLite and Postgres behave differently: ignoring case, the check constraint, booleans, times | Unicode `lower` on SQLite, the `UtcDateTime` type kept, and a check by hand of every section against Supabase. The unit tests only cover SQLite |
| Migrations and `tables.py` drift apart | `test_migrations.py` compares them |
| The keys can't be fetched because Supabase is unreachable | They're fetched once and cached. Until they're fetched, the API answers `503` "Can't check your sign-in right now. Try again in a moment." |
| The token is kept in localStorage, where a script injected into the page could read it | React escapes everything it shows, website links open only for `http` and `https`, and the page loads no outside scripts |
| `npm run seed` wipes the whole team's data | It names the database's host and asks for `yes` |
| Supabase's free pooler allows few connections | A pool of 5 on one Render instance |
| Render's free plan sleeps, and needs Node.js to build | The first visit after 15 minutes takes up to a minute, and the spec says so. The build installs what it needs |
| Parallel agents collide | Each file has one owner. Only part 1 edits `uv.lock`, and only part 2 edits `package-lock.json` |
| A unit test runs over a second on this computer, and much slower in CI | One key per run, an empty SQLite database per test, and the slowest tests are printed in every run |

## Proof

### Unit tests

Backend (pytest):

- `test_auth.py`: every route under `/api` refuses with no token, an expired one, one signed by another key, and one for another audience. A valid token works. The user comes from the token even when the body names someone else. A name falls back from `full_name` to `name` to nothing.
- `test_database.py`: the tests use SQLite, whatever the environment says. Ignoring case works on accented letters.
- `test_migrations.py`: every migration on a fresh SQLite file gives exactly the tables in `tables.py`. Every table gets row level security on Postgres, and none is turned on for SQLite.
- `test_sample_data.py`: the sample data has no authors, and isn't added again after every record is deleted.
- `test_authors.py`: adding sets who added and who last changed. Editing, moving, the knock-on customer change and marking a follow-up done each set who last changed. A renamed user shows their new name. A stage change records who moved it.
- `test_search.py`: finds each kind by part of a name in any case and with accents. `%` and `_` match themselves. At most 5 of each kind. Empty `q` returns nothing. Signed out is refused.
- `test_app.py`: other websites and non-JSON writes are still refused. The built frontend is served at any non-API address, and an unknown `/api` address is a `404`.
- The existing tests pass unchanged, signed in.

Frontend (Vitest):

- `auth.test.ts`: the words for a wrong password, no connection and an ended session.
- `api.test.ts`: the token goes with each request, and a `401` signs out.
- `people.test.ts`: names, the email fallback, "Sample data", and initials for one word, several words and an email.
- `search.test.ts`: waits for typing to stop, and keeps results grouped and in order.
- `mode.test.ts`: light, dark and system, a saved `dark` from before, something unexpected, and blocked storage.

### End-to-end tests (Playwright, against the fake)

- `sign-in.spec.ts`: signed out, every address shows the sign-in screen, and you land on the page you asked for after signing in. A wrong password shows its message and keeps the email. A reload stays signed in. An ended session goes back to sign-in with its message.
- `authors.spec.ts`: a record added in the test shows "Pat Tester". A sample record shows "Sample data". A record added as Lee shows Lee's email. Timeline and recent activity entries show who added them.
- `search.spec.ts`: finds an organization, a contact and a deal by part of a name in another case, by mouse and by keyboard. Shows "Nothing matches". `/` jumps to the box. The top bar stays put while scrolling.
- `theme.spec.ts`: the dark mode tests, through the menu. System follows the emulated color scheme and its change without a reload. The choice survives a reload. Blocked storage shows its message. No flash of light mode.
- `user-menu.spec.ts`: the initials and the name and email. Sign out shows the sign-in screen and clears the data. Signing out in one tab signs out the other. Works by keyboard.
- Every existing spec passes signed in, with no console errors and no requests leaving this computer.

### By hand

- `npm run check` passes with `.env` filled in, with it empty, and with the network off (criterion 1).
- With a user added in Supabase's dashboard with a `full_name`, sign in with `npm run dev`, then with `npm run build && npm start`. Add, edit, move and search. Sign in as a second user in another browser and see the first user's name on their records (criteria 2 to 6).
- Deploying to Render needs your Render account, so we do it together at the end.
