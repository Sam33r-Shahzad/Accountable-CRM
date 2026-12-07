# Status

The MVP in `docs/spec.md` is built, following `docs/changes/mvp/plan.md`: the dashboard, organizations, contacts, deals and the pipeline.

Dark mode is built, following `docs/changes/dark-mode/plan.md`: a switch at the bottom of the sidebar, remembered in the browser. Screenshots of the dashboard and pipeline in both modes are in `docs/changes/dark-mode/`.

The spec is split by product area: `docs/spec.md` is a short summary with an index, and the detail is in one file per area in `docs/specs/`. What it says didn't change.

Sign-in, search and a user menu are built, following `docs/changes/multi-user/plan.md`, with what changed while building listed there. Accountable is now for a small team: the data is in Postgres on Supabase, everyone signs in with Supabase Auth, every record shows who added it, a search box in the top bar finds any record, and the menu under your initials holds signing out. Screenshots of the sign-in screen, the menu and search in both themes are in `docs/changes/multi-user/`. It hasn't been deployed to Render yet.

The **Dark mode** switch is back at the bottom of the sidebar, following `docs/changes/sidebar-theme-switch/plan.md`, and the theme has left the user menu. There are two themes again, light and dark. A browser that chose System opens as the device is set, until the switch is used. Screenshots of the sidebar in both modes are in `docs/changes/sidebar-theme-switch/`.

## Setting it up

1. In Supabase's dashboard, under Project Settings, copy into `.env` the project URL as `SUPABASE_URL`, the publishable key as `SUPABASE_PUBLISHABLE_KEY`, and the **session pooler** connection string, with the database password, as `DATABASE_URL`. The direct connection only works over IPv6, which Render's free plan doesn't have.
2. Add each person under Authentication > Users > Add user, with "Auto Confirm User" ticked. To show their name rather than their email, run in the SQL editor: `update auth.users set raw_user_meta_data = raw_user_meta_data || '{"full_name": "Their Name"}' where email = 'them@example.com';`
3. `npm run dev`. The first start creates the tables in Supabase and adds the sample data.
4. **Render**: New > Blueprint, choose this repository, and Render reads `render.yaml`. Enter the three settings when it asks. It builds, starts, and answers at its `onrender.com` address.

## How to use it

You need Node.js 24 or later and uv (see `course/SETUP.md`). `npm run check` also needs gitleaks: `brew install gitleaks` on a Mac, or see https://github.com/gitleaks/gitleaks#installing. Run these from the repo's folder:

| Command | What it does |
|---|---|
| `npm run dev` | Starts Accountable against Supabase, with the settings in `.env`. Open http://localhost:5173 and sign in. It stops and says so if a setting is missing. Press Ctrl+C to stop it |
| `npm run dev -- --test` | Starts it with a fake sign-in and made-up data, never reaching Supabase. Sign in as `pat@example.test` with `pat-fake-password`, or `lee@example.test` with `lee-fake-password`. For ui-check and trying things out |
| `npm run build`, then `npm start` | Builds the app and runs it the way Render does, at http://localhost:8000, against Supabase |
| `npm test` | Runs every backend, frontend and end-to-end test, and fails if any fail or if backend or frontend unit test coverage is under 80%. The report is `test-report/index.html`. It uses its own database and a fake sign-in, and starts the app itself, so it can run while the app is open and never reaches Supabase. Run `npm run dev` once first. Needs Google Chrome |
| `npm run check` | Runs every check and fails if any fail: Prettier, ESLint, ruff format, ruff check, tsc, ty, gitleaks over the files and the git history, then `npm test`. Run it before calling work done |
| `npm run check:quick` | The same, without the end-to-end and speed tests |
| `npm run format` | Fixes the formatting with Prettier and ruff format |
| `npm run seed` | Deletes everything in Supabase, for everyone, and brings back the sample data. It names the database and asks first. `npm run seed -- --yes` doesn't |

The data is in Supabase, shared by everyone. The old `data/accountable.db` isn't used any more, and wasn't moved to Supabase. After changing backend code, stop the app and start it again. Changes to the frontend show at once.

## Not checked yet

- Deploying to Render. `render.yaml` is written but hasn't been used.
- Signing in against Supabase by a real person, with `npm run dev` and with `npm run build` then `npm start`. Both have been started against Supabase: the first start created the tables and the sample data, the page and links to records load, the API refuses without signing in, and Supabase answers a wrong password as the app expects. Signing in needs your password.
- `frontend/dist/`, made by `npm run build`, holds the publishable key on purpose, so gitleaks flags it and `npm run check` fails while it's there. Delete it after use, or add `^frontend/dist/` to `.gitleaks.toml`'s allowlist.
- The Postgres-only code: the row level security migration, the board's advisory lock, `setval` and the upsert of `users`. The unit tests use SQLite only. On Supabase, every table already had row level security on (checked on 7 December 2026), from the project's own `rls_auto_enable()` trigger. The migration turns it on again at the next start, which changes nothing there.
- Review nits from the multi-user change, not fixed:
  - With `SUPABASE_URL` empty, `backend/auth.py`'s `supabase_keys` may answer a 500 rather than a 401 or 503.
  - In `backend/crm/deals.py`, `move_deal` and `edit_deal` read the deal's stage before `put_in_column` takes the advisory lock. Two moves of one deal at the same moment, on Postgres, could record the wrong `from_stage` in its stage history.
  - `backend/auth.py` accepts only ES256 tokens. A Supabase project still on the older HS256 secret would refuse every sign-in, and the spec doesn't say so.

- Windows and Linux. It has only been run on a Mac.
- How long a person takes to log a call or add a deal. The steps are few, but nobody has timed them by hand.
- Error toasts in dark mode. The toaster is still set to sonner's light theme. Its colors come from tokens, and the "Follow-up marked done" toast looks right, but an error toast hasn't been seen in dark mode.

- During the multi-user change, one full run of `npm run check` had three browser tests fail with server errors (500) and a failed reset of a test database. The backend's error wasn't kept, and the next five full runs passed every test. If it happens again, keep the backend's output from the run.
- One browser test once failed because the first page never finished loading. It hasn't happened again in over 200 fresh starts, and the cause isn't known. If a page hangs, refresh it.

## Good to know

- `typescript` in `frontend/package.json` is TypeScript 6, because typescript-eslint doesn't support TypeScript 7 yet. TypeScript 7 is installed as `@typescript/native`, and its `tsc` is the one `npm run check` runs. Once typescript-eslint supports 7, drop the alias.
- ESLint is on version 9, the newest that eslint-plugin-jsx-a11y supports.
- Frontend unit test coverage is measured over the logic (`.ts` files). The screens (`.tsx`) are covered by the end-to-end tests.
- `.gitleaks.toml` lets the git-ignored `.env` hold secrets, and skips installed and generated folders.
- `git commit` runs a pre-commit hook from `lefthook.yml`, which `npm install` sets up. It formats the staged files and re-stages them, then runs ESLint, ruff check, tsc, ty and gitleaks. It skips the tests to stay quick, so run `npm run check` too. `LEFTHOOK=0 git commit` skips it in an emergency.
- GitHub Actions runs `.github/workflows/ci.yml` on every push to any branch. One job, `check`, scans the files and history with gitleaks first, so a leaked secret fails it at once. Then it runs `npm run check` with the runner's own Google Chrome. If anything fails, the test report and Playwright's failure screenshots are attached to the run as `test-report`. It needs no secrets. It hasn't run on GitHub yet.
- Claude Code has two project subagents in `.claude/agents/`, both on Sonnet and both read-only. `reviewer` reviews the current branch against `main` using `docs/REVIEW.md` and reports Important findings and up to five nits. It can run shell commands, so being read-only rests on its instructions. `ui-check` opens each page of the running app with the Playwright MCP server, in each theme and at a narrow width, signed in as the fake Pat. It checks each page against the brand skill and the spec, saves screenshots in the git-ignored `.playwright-mcp/`, and reports what is broken or off-brand. It needs `npm run dev -- --test` running first, so it never touches Supabase. It uses the `playwright` MCP server from your own Claude Code settings, not one set up in the repo.
- Claude Code's hooks are in `.claude/settings.json`, with their scripts in `.claude/hooks/`. When Claude finishes a turn, `npm run check:quick` runs from the repo's folder, wherever Claude's shell has moved to, and a failure is sent back to it to fix, once. Claude can't edit `.env` with its file tools, or with common shell commands such as `>`, `tee`, `sed -i`, `cp` or `rm`. The shell check is a best effort, so `.env` is still only as safe as what Claude is allowed to run.

- Any change to the database's tables is a new Alembic migration in `backend/migrations/versions/`: `uv run alembic revision --autogenerate -m "..."` with `ACCOUNTABLE_DATABASE` pointing at a scratch file, then read and tidy it. Each start runs the migrations. `backend/tests/test_migrations.py` fails if they don't match the tables. A new table also goes in the row level security migration's list, or a new migration that turns it on, as Supabase's API would otherwise show it to anyone with the publishable key; `test_migrations.py` fails if one is missed.
- `ACCOUNTABLE_DATABASE` always wins over `DATABASE_URL`, so a test can't reach Supabase. With neither set, the backend won't start.
- The fake sign-in in `scripts/fake-auth.mjs` answers only what auth-js uses. `@supabase/auth-js` is pinned to an exact version, so an upgrade is a choice: after one, sign in against Supabase by hand as well as running the tests.
- Supabase's security advisor warns about `public.rls_auto_enable()`, a function the project already had, which signed-out visitors can run. It wasn't added by Accountable and was left alone. It also suggests turning on leaked password protection, under Authentication.
- Colors live only in `frontend/src/styles.css`. A new color needs a token with a light and a dark value, and its text pairs added to `frontend/src/lib/contrast.test.ts`. `.dark` overrides only the tokens that change.
- The script at the top of `frontend/index.html` reads the same storage key and the same values (light, dark, and system saved before the switch came back) as `frontend/src/lib/mode.ts`. A unit test runs that script, so changing one without the other fails.
- Totals on the dashboard and pipeline are in whole dollars. A deal's own value shows cents when there are some.
