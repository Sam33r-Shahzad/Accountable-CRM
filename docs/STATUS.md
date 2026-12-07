# Status

The MVP in `docs/spec.md` is built, following `docs/changes/mvp/plan.md`: the dashboard, organizations, contacts, deals and the pipeline.

Dark mode is built, following `docs/changes/dark-mode/plan.md`: a switch at the bottom of the sidebar, remembered in the browser. Screenshots of the dashboard and pipeline in both modes are in `docs/changes/dark-mode/`.

The spec is split by product area: `docs/spec.md` is a short summary with an index, and the detail is in one file per area in `docs/specs/`. What it says didn't change.

The next change, sign-in, search and a user menu, is planned in `docs/changes/multi-user/` but not built.

## How to use it

You need Node.js 24 or later and uv (see `course/SETUP.md`). `npm run check` also needs gitleaks: `brew install gitleaks` on a Mac, or see https://github.com/gitleaks/gitleaks#installing. Run these from the repo's folder:

| Command | What it does |
|---|---|
| `npm run dev` | Starts Accountable. Open http://localhost:5173. The first start needs the internet, and later ones don't. Press Ctrl+C to stop it |
| `npm test` | Runs every backend, frontend and end-to-end test, and fails if any fail or if backend or frontend unit test coverage is under 80%. The report is `test-report/index.html`. It uses its own database and starts the app itself, so it can run while the app is open. Run `npm run dev` once first. Needs Google Chrome |
| `npm run check` | Runs every check and fails if any fail: Prettier, ESLint, ruff format, ruff check, tsc, ty, gitleaks over the files and the git history, then `npm test`. Run it before calling work done |
| `npm run check:quick` | The same, without the end-to-end and speed tests |
| `npm run format` | Fixes the formatting with Prettier and ruff format |
| `npm run seed` | Deletes everything and brings back the sample data. It asks first. `npm run seed -- --yes` doesn't |

Your data is in `data/accountable.db`, which is never committed. After changing backend code, stop the app and start it again. Changes to the frontend show at once.

## Not checked yet

- Windows and Linux. It has only been run on a Mac.
- How long a person takes to log a call or add a deal. The steps are few, but nobody has timed them by hand.
- Error toasts in dark mode. The toaster is still set to sonner's light theme. Its colors come from tokens, and the "Follow-up marked done" toast looks right, but an error toast hasn't been seen in dark mode.

- One browser test once failed because the first page never finished loading. It hasn't happened again in over 200 fresh starts, and the cause isn't known. If a page hangs, refresh it.

## Good to know

- `typescript` in `frontend/package.json` is TypeScript 6, because typescript-eslint doesn't support TypeScript 7 yet. TypeScript 7 is installed as `@typescript/native`, and its `tsc` is the one `npm run check` runs. Once typescript-eslint supports 7, drop the alias.
- ESLint is on version 9, the newest that eslint-plugin-jsx-a11y supports.
- Frontend unit test coverage is measured over the logic (`.ts` files). The screens (`.tsx`) are covered by the end-to-end tests.
- `.gitleaks.toml` lets the git-ignored `.env` hold secrets, and skips installed and generated folders.
- `git commit` runs a pre-commit hook from `lefthook.yml`, which `npm install` sets up. It formats the staged files and re-stages them, then runs ESLint, ruff check, tsc, ty and gitleaks. It skips the tests to stay quick, so run `npm run check` too. `LEFTHOOK=0 git commit` skips it in an emergency.
- GitHub Actions runs `.github/workflows/ci.yml` on every push to any branch. One job, `check`, scans the files and history with gitleaks first, so a leaked secret fails it at once. Then it runs `npm run check` with the runner's own Google Chrome. If anything fails, the test report and Playwright's failure screenshots are attached to the run as `test-report`. It needs no secrets. It hasn't run on GitHub yet.
- Claude Code has two project subagents in `.claude/agents/`, both on Sonnet and both read-only. `reviewer` reviews the current branch against `main` using `docs/REVIEW.md` and reports Important findings and up to five nits. It can run shell commands, so being read-only rests on its instructions. `ui-check` opens each page of the running app with the Playwright MCP server, in light mode, dark mode and at a narrow width. It checks each page against the brand skill and `docs/spec.md`, saves screenshots in the git-ignored `.playwright-mcp/`, and reports what is broken or off-brand. It needs `npm run dev` running first. It uses the `playwright` MCP server from your own Claude Code settings, not one set up in the repo.
- Claude Code's hooks are in `.claude/settings.json`, with their scripts in `.claude/hooks/`. When Claude finishes a turn, `npm run check:quick` runs from the repo's folder, wherever Claude's shell has moved to, and a failure is sent back to it to fix, once. Claude can't edit `.env` with its file tools, or with common shell commands such as `>`, `tee`, `sed -i`, `cp` or `rm`. The shell check is a best effort, so `.env` is still only as safe as what Claude is allowed to run.

- Any change to the database's tables needs a way to upgrade existing data first, because tables are only created when the database is new.
- Colors live only in `frontend/src/styles.css`. A new color needs a token with a light and a dark value, and its text pairs added to `frontend/src/lib/contrast.test.ts`. `.dark` overrides only the tokens that change.
- The script at the top of `frontend/index.html` reads the same storage key as `frontend/src/lib/mode.ts`. A unit test runs that script, so changing one without the other fails.
- Totals on the dashboard and pipeline are in whole dollars. A deal's own value shows cents when there are some.
