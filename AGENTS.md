# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: what the product is and does today. Read this first
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them in every change
- `docs/BRAND.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: the review policy

## Checks

Run `npm run check` before calling any work done, and fix what it finds without weakening a rule. If a rule doesn't suit the project, ask first. It runs Prettier, ESLint, ruff, tsc, ty, gitleaks and every test, with at least 80% unit test coverage, and fails if any of them fails. `npm run check:quick` is the same without the end-to-end tests, and `npm run format` fixes the formatting.

Hooks run some of this for you. A git pre-commit hook (`lefthook.yml`) formats the staged files and runs lint, types and gitleaks. In Claude Code, `.claude/settings.json` runs `npm run check:quick` when you finish a turn and sends back any failure once, and blocks every edit to `.env`, which only the user changes.

## Changes

Each change has its own folder, `docs/changes/<branch_name>/`, named after its git branch, holding its `intent.md` (what the change is for) and `plan.md` (how it's built).

- Read only the current change's folder, the one matching the current branch. Ignore the folders of other changes: they're history, and `docs/spec.md` already describes what they built.
- When the build departs from `plan.md`, such as a renamed file or token or a value changed after seeing it on screen, update `plan.md` in the same step and say why.
- Describe in `docs/spec.md` everything a user could notice, as you build it, not only what the intent asked for: what happens when something fails or is blocked, several tabs open at once, things that stay on screen while scrolling, and the parts the browser draws itself.
- When a change is done, update `docs/spec.md` so it describes the product as it now stands.
- At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md` to improve the harness.

Update `docs/STATUS.md` when you finish a piece of work
