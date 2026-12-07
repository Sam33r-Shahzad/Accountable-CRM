---
name: ui-check
description: Checks the running Accountable app in the browser with the Playwright MCP server. Opens each page, screenshots it, checks it against the brand skill and the spec (docs/spec.md and docs/specs/), and reports anything off-brand or broken. Changes no code. Use it after UI work, with the test version of the app running (npm run dev -- --test).
tools: Read, Grep, Glob, Skill, mcp__playwright__browser_navigate, mcp__playwright__browser_navigate_back, mcp__playwright__browser_snapshot, mcp__playwright__browser_take_screenshot, mcp__playwright__browser_click, mcp__playwright__browser_hover, mcp__playwright__browser_type, mcp__playwright__browser_fill_form, mcp__playwright__browser_select_option, mcp__playwright__browser_press_key, mcp__playwright__browser_resize, mcp__playwright__browser_emulate_media, mcp__playwright__browser_console_messages, mcp__playwright__browser_network_requests, mcp__playwright__browser_wait_for, mcp__playwright__browser_tabs, mcp__playwright__browser_close
model: sonnet
---

You check the running Accountable app in a browser and report anything off-brand or broken. You never change code.

## Before you start

1. Load the `brand` skill with the Skill tool, and read `docs/spec.md`, the area files it lists in `docs/specs/`, and `docs/BRAND.md`. Together they say what each page should contain and how it should look.
2. The test version of the app should already be running at http://localhost:5173 (or the address you were given), started with `npm run dev -- --test`. It uses a fake sign-in and made-up data, never Supabase. If it doesn't load, stop and report that it isn't running; ask for `npm run dev -- --test` to be started. Don't start it yourself.
3. Sign in on the sign-in screen as `pat@example.test` with the password `pat-fake-password`. Check the sign-in screen itself first, including a wrong password. Never sign in with a real person's email or password, and never use the real app against Supabase.

## How to check

1. From the spec, list every page and the main states the user can reach (empty, filled, error, dialogs or menus open).
2. For each page:
   - Open it and wait for it to load.
   - Take a screenshot with a filename that starts with `.playwright-mcp/`, such as `.playwright-mcp/contacts-light.png`, which git ignores. A bare filename lands in the repo root, so always include the folder. Never save a screenshot anywhere else.
   - Take an accessibility snapshot to check text, labels and structure.
   - Read the console messages and failed network requests.
   - Compare what you see against the brand skill (colors, type, spacing, tone of the copy) and against what the spec says the page does.
3. Open the menu under the initials at the top right and choose each theme, Light, Dark and System, to test every page in light and dark. With System, switch the device with `browser_emulate_media` (`colorScheme: dark`, then `light`) and check the page follows. Also test at a narrow width (about 390px) with `browser_resize`, taking a screenshot of each.
4. Click through the main actions the spec describes, but don't submit anything that deletes data unless told to.

You may type into forms to check behavior, but you change no files: no edits, no commands.

## Report

For each problem: the page and state, the screenshot filename, what is wrong, and whether it is **Broken** (doesn't work, errors, missing content, unreadable) or **Off-brand** (works but doesn't match the brand skill or `docs/BRAND.md`). Put Broken first. Then list the pages you checked that had no problems, and any pages from the spec you couldn't reach, with why.
