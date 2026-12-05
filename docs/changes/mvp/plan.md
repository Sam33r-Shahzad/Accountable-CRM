# Plan: the Accountable MVP

How we build `docs/spec.md`, which delivers `docs/changes/mvp/intent.md`. The dashboard follows `docs/mockups/a-month-by-month.html`.

## What's going to change

Nothing is built yet, so almost everything is new. The only existing file that changes is `docs/STATUS.md`.

| Where | What it holds |
|---|---|
| `package.json`, `package-lock.json` | The `dev`, `test` and `seed` commands, with `frontend/` as a workspace |
| `pyproject.toml`, `uv.lock` | Python 3.12 and the backend's libraries |
| `scripts/` | Installing missing libraries, checking the ports, and starting and stopping both servers. Uses only what comes with Node.js, because it runs before anything is installed |
| `backend/`, `frontend/` | The app, laid out below |
| `e2e/`, `playwright.config.ts` | Browser tests |
| `data/accountable.db` | The user's data. Created on first start and never committed |

### Folders

Code is grouped by business area. The CRM is the first, and a later one, such as invoices, gets its own folder beside `crm/` in both the backend and the frontend.

```text
backend/
  main.py             starts the API, and creates the database on first start
  database.py         the database connection
  crm/
    tables.py         the five tables
    organizations.py
    contacts.py
    deals.py          includes the stage rules, which are applied only here
    activities.py     includes the timeline
    dashboard.py      every dashboard figure
    sample_data.py    includes the reset command
  tests/

frontend/src/
  main.tsx            starts the app, and lists its pages
  styles.css          the brand's colors, fonts and shapes
  components/         parts any area can use: sidebar, table, side panel, delete dialog
    ui/               shadcn/ui's own files
  lib/                calling the API, and showing money and dates
  crm/
    api.ts            the CRM's record types and API calls
    dashboard/        the page and its charts
    organizations/    the table, record page and form
    contacts/         the table, record page and form
    deals/            the table, record page, form and stage badge
    pipeline/         the board, columns and cards
    activities/       the timeline and activity form
```

- Each backend file for a kind of record holds its API addresses, the checks on what's sent, and its database queries. Split one only when it gets hard to follow.
- A CRM part stays in the section it belongs to, even when other CRM sections use it, such as the stage badge. It moves to `components/` when a second business area needs it.
- `components/` and `lib/` never import from `crm/`, and neither does `database.py`.
- No service or repository layers, base classes or catch-all helper files. The exception is `lib/utils.ts`, which shadcn/ui creates and needs.
- Frontend unit tests sit beside the file they test.

### Choices where the spec is silent

These are what we'll build unless you say otherwise.

1. **Badges for open stages** are a small square of the stage's color beside its name. Small text on Cerulean is hard to read in white (4.0:1) or Midnight (3.1:1), so Negotiation can't be a filled badge. Won and Lost stay filled.
2. **A deal created as Won or Lost** uses the close date entered, also keeps it as the expected date in case the deal is reopened, and adds no "Moved from" entry. If it's Lost, the funnel counts it at New.
3. **A won or lost deal's close date** can't be in the future, because its revenue would be missing from the charts.
4. **Moving between Won and Lost** sets the close date to today and keeps the last open stage.
5. **Changing the main contact of a deal that's already won** doesn't make the new contact a customer. Only winning or creating the deal does.
6. **"Done"** appears only on activities with a follow-up date.
7. **A deal's value** can be up to $999,999,999.99. Cents show only when there are some.

## Order of work

Each phase ends with its tests passing and the app working. The pipeline comes early because it's the riskiest part.

### 1. Start the app

- Set up the project, the database tables and `npm run dev`.
- Create the tables and sample data in one transaction, so a failed first start leaves nothing half made.
- Add `npm run seed`. It replaces the data inside the database and never deletes the file, so it works while the app is running, including on Windows.
- Set up `npm test` to run the backend, frontend and browser tests.

**Done when:** a fresh copy starts with one command and shows a page with data from the database.

### 2. Rules and API

- Write the stage rules with their tests first, then every address in the spec's API table.
- Include the counts the delete messages need. Deleting an organization affects all its deals, not only the open ones in its table column.
- Write the dashboard figures and check them against a small set of data worked out by hand.

**Done when:** every rule in the spec has a passing backend test.

### 3. App frame and Deals

- Build the sidebar, colors, fonts and shared parts from mockup A.
- Build the Deals table with search, sorting, pages, add, edit and delete. It's the hardest table, so the others can reuse it.
- Keep search, sorting, filters and page number in the web address, so they survive opening a record and coming back.
- When a form changes a deal's stage, always send the probability and close date shown. Otherwise a figure the user typed could be replaced by the automatic one.

**Check with you:** only the dashboard has a mockup, so look at the Deals screen before the others copy its style.

### 4. Pipeline

- Build the board, then dragging by mouse, then moving by keyboard, including into empty columns.
- Save moves one at a time in the order they were made, and refresh from the server only after the last one.
- Try it with 500 deals now, not at the end.

**Check with you:** drag some cards and see how it feels.

### 5. Organizations, Contacts and record pages

- Build the two remaining tables, with the contact status filter.
- Build the three record pages.
- Build the timeline, with the form for logging an activity at the top.

**Done when:** every record can be opened, edited and followed through its links.

### 6. Dashboard

- Build mockup A with real figures. The line and bar charts share one timeline and highlight the same month.
- Add ticking off follow-ups, with Undo.

**Done when:** it matches the mockup side by side, and winning a deal changes its figures.

### 7. Finish

- Check the loading, empty and error states, keyboard use, speed, and working offline.
- Do the full walkthrough in Chrome and fix what it finds.
- Update `docs/STATUS.md` with what's built and how to run, test and reset it.

## Risks

Most serious first.

| Risk | What we'll do |
|---|---|
| **Cards jump or land in the wrong place**, especially with quick moves or a failed save | Build it in phase 4 with time to spare. The server decides the order of each column and returns it. Test quick moves and a failed save |
| **The user's data is lost** | Add sample data only when the tables don't exist. The reset asks first. Tests use their own database file. After the MVP, any change to the tables needs a way to upgrade existing data |
| **Dates are a day out**, because browsers read a plain date as UTC | Handle close and follow-up dates as plain dates everywhere, and mark times as UTC. Run the date tests in time zones ahead of and behind UTC |
| **Starting fails on Windows or Linux**, or leaves a server running after it's stopped | Keep the start script small, with no Mac-only commands. We can test only on this Mac, so someone needs to try Windows and Linux before we claim they work |
| **Another website changes the data**, since there's no sign-in | Accept requests only from this computer, for this app's own address, and only as JSON. Test that others are refused |
| **Links between records aren't enforced.** SQLite leaves this off by default | Turn it on for every connection, and test each deletion rule against a real database file |
| **Figures disagree between screens** | The server calculates the dashboard, and the board calculates its own totals so they change at once. Both add up whole cents and round only at the end. A browser test compares them |
| **Long lists feel slow** | Load linked names and counts in one query. Show only the closest matches when choosing from 1,000 contacts |
| **The look drifts from the brand**, because shadcn/ui and Recharts bring their own styles, such as outlined panels | Set the brand's colors and shapes once in phase 3, and compare each screen with the brand as it's built |

## Proof

`npm test` runs every automated test and fails if any fails. It starts the app itself, on its own ports and with its own database, so it never touches your data.

| Intent criterion | Automated tests | Checked by hand |
|---|---|---|
| 1. Easy to start | Sample data is added once, and doesn't return after everything is deleted | Start a fresh copy with `npm run dev`. Start it again with the port in use, and with no internet |
| 2. Records | Browser: add, search, sort, edit and delete each kind, then refresh, then restart the app. Backend: required fields, deletion rules, reset | Read each delete message against what is really deleted |
| 3. Filter and links | Browser: status filter with search, coming back from a record, links on each record page | |
| 4. Pipeline | Browser: drag between columns, within a column and into an empty one, by mouse and by keyboard. Check the totals, then refresh. Make a save fail and see the card go back. Backend: every stage change, including reopening | Drag cards around the way a salesperson would |
| 5. Timeline and follow-ups | Browser: log, edit and delete an activity, mark a follow-up done and undo it, change a stage. Backend: newest first, and a contact's timeline includes their deals | |
| 6. Dashboard figures | Backend: every figure against the hand-worked data, including lost deals in the funnel and the edges of the 12 months. Browser: win a deal and add a follow-up, and see both appear | |
| 7. Look | | Compare the dashboard with mockup A and every screen with the brand, at 1280 and 1440 pixels wide |
| 8. Real use | Every browser test fails if the console shows an unexpected error, or if the page contacts anything outside this computer | Use every section and every action in Chrome, from start to finish |
| 9. Speed | Browser: each screen shows its data within a second with 1,000 contacts, 300 organizations and 500 deals | Time logging a call and adding a deal. Each takes under 30 seconds |

Frontend unit tests cover money, dates, late deals and the board's totals.

The MVP is done when all of this passes. Anything we couldn't check, such as Windows, is listed in `docs/STATUS.md`.
