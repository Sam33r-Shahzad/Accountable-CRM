# Accountable

A sales CRM web application built and hardened with an AI-native SDLC and harness engineering workflow.

## Overview

Accountable helps manage contacts, deals, and daily sales workflows with a clean UI, dark mode support, automated quality checks, and documented specifications.

## Project Structure & Harness

* `AGENTS.md` — Primary repository instructions and operating rules for coding agents.
* `docs/spec.md` — Functional specification and expected behavior across pages and states.
* `docs/BRAND.md` — Visual identity, typography, colors, and copy standards.
* `docs/STANDARDS.md` — Engineering, testing, and code quality standards.
* `docs/STATUS.md` — Current project status and active milestones.
* `docs/REVIEW.md` & `docs/IMPROVE.md` — Code review checklist and iterative harness improvement notes.
* `docs/changes/` — Per-change intent and implementation plans.
* `.claude/agents/` — Specialized subagents (`reviewer` and `ui-check`) for read-only code review and browser UI verification.

## Getting Started

1. Install dependencies:
npm install
Start the development server:
npm run dev
Open the app at http://localhost:5173.

Checks & Quality Gates
Quick check: npm run check:quick (runs fast verification steps, including CI checks)

Full check: npm run check (runs the full verification suite including end-to-end tests)

Pre-commit (lefthook): Runs formatting, lint, and secret checks before committing.

Subagents
reviewer (.claude/agents/reviewer.md): Reviews branch or commit changes against docs/REVIEW.md in read-only mode.

ui-check (.claude/agents/ui-check.md): Inspects running pages in the browser via Playwright MCP across light/dark modes and desktop/mobile widths against docs/spec.md and the brand skill.