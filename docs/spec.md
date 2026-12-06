# Spec: Accountable

What Accountable is and does today, and how it's built. This is the authority on the product: when code and this spec disagree, one of them is wrong. Each change updates this spec as part of the change.

The technology is in `docs/TECH_STACK.md`. The look follows the brand skill (`.claude/skills/brand/SKILL.md`), with fonts and colors from `docs/BRAND.md`. The dashboard follows `docs/mockups/a-month-by-month.html`.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials well, and feels sharp, modern and professional.

### Who uses it

- One salesperson, using Accountable on their own computer every day.
- No other systems are involved.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance, with charts, the open pipeline, a sales funnel, follow-ups and recent activity.
- **Organizations**: the companies we do business with. Open one to see its contacts and deals.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization, deals and timeline.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and timeline.
- **Pipeline**: the deals as cards on a board, one column per stage, moved by dragging.

### Four kinds of record

- **Organization**: a company we do business with. Has many contacts and many deals.
- **Contact**: a person we deal with, with a status of lead, qualified or customer. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale, with an organization and a main contact, a stage, a value in US dollars, a probability of close and a close date.
- **Activity**: a note, call or email logged on a contact or a deal, optionally with a follow-up date that stays on the dashboard until it's marked done.

Stage changes are kept too, and appear in timelines beside activities.

### Limits

- Works comfortably with a small business's data: up to about 1,000 contacts and a few hundred deals.
- Runs locally with one command and needs no internet connection once installed.
- Every change is kept across a browser refresh and a restart.
- Light mode by default, with a dark mode the user can switch to. Designed for a laptop or desktop screen.
- Not included: sign-in, user accounts or several users; following the device's own dark mode setting; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Requirements

### Rules for records

| Record | Required | Optional |
|---|---|---|
| Organization | Name | Website, industry, notes |
| Contact | Name, status (starts as Lead) | Email, phone, job title, organization |
| Deal | Name, stage, value, close date | Organization, main contact, probability (starts at the stage's usual figure) |
| Activity | Type, description, when it happened (starts as now), one contact or one deal | Follow-up date, done |

- Values are US dollars, from $0 up to $999,999,999.99. Cents show only when there are some. Probability is a whole number from 0 to 100.
- An activity can't have happened in the future. Something still to do is a follow-up date.
- "Done" appears only on activities with a follow-up date.
- Choosing a deal's main contact fills in their organization if the deal has none.
- Duplicate names are allowed.

### Deal stages

| Stage | Usual probability | Open or closed |
|---|---|---|
| New | 10% | Open |
| Qualified | 25% | Open |
| Proposal | 50% | Open |
| Negotiation | 75% | Open |
| Won | 100%, fixed | Closed |
| Lost | 0%, fixed | Closed |

Changing a deal's stage, by dragging or in its form, does all of this together:

- sets the new stage's usual probability. A probability set by hand is kept until the stage changes
- adds "Moved from Proposal to Negotiation" to the timeline and to the dashboard's recent activity
- on moving to Won or Lost, sets the close date to today. It can be edited afterwards
- on moving between Won and Lost, sets the close date to today again
- on moving to Won, makes the main contact a customer
- on reopening a won or lost deal, brings back its earlier expected close date, so undoing an accidental drag loses nothing. If that date has passed, the deal shows as late

In the form, the new probability and close date appear as soon as the stage is picked, and can be changed before saving.

Other rules:

- A won or lost deal's close date can't be in the future, because its revenue would be missing from the charts.
- A deal created as Won or Lost uses the close date entered, keeps it as the expected date in case the deal is reopened, and adds no "Moved from" entry. A deal created as Won makes its main contact a customer.
- A contact made a customer by a won deal stays a customer if the deal is reopened. Changing the main contact of a deal that's already won doesn't make the new contact a customer. The status can always be changed by hand.

An open deal is **late** when its close date is before today. It stands out in the deals table and on its pipeline card. **Expected revenue** is value times probability, for open deals only.

### Dashboard

"The last 12 months" means the current month and the 11 before it.

| Part | Shows |
|---|---|
| Headline figures | Revenue won this month, deals won this month, open pipeline, expected revenue |
| Line chart | Revenue won in each of the last 12 months, by close date |
| Bar chart | Number of deals won in each of the last 12 months |
| Open pipeline | Value and expected revenue at each open stage, with a thin segmented bar |
| Sales funnel | Value that reached each stage from New to Won |
| Follow-ups | Every follow-up not yet done, oldest date first, marked Overdue, Today or Upcoming |
| Recent activity | The latest 10 activities and stage changes |

- The line and bar charts share one timeline and highlight the same month.
- The funnel covers open deals and deals closed in the last 12 months. Each deal counts at its current stage and every stage before it. A lost deal counts up to the last open stage it was in, and one created as Lost counts at New.
- Totals are shown in whole dollars.
- A follow-up can be ticked as done here, with an Undo. Each entry links to its contact or deal.

### Organizations, Contacts and Deals

| Table | Columns | Search covers |
|---|---|---|
| Organizations | Name, industry, website, contacts, open deals | Name, industry, website |
| Contacts | Name, organization, job title, email, phone, status | Name, organization, job title, email, phone |
| Deals | Name, organization, main contact, stage, value, probability, close date | Name, organization, main contact, stage |

- Every column sorts by clicking its heading. Stage sorts in pipeline order. Tables show 50 rows a page.
- Contacts also has a status filter, which works together with search.
- Search, sorting, filters and page number are kept in the web address, so they're still there on coming back from a record.
- Add and edit open a panel over the page. Each row has edit and delete.
- An organization's page shows its details, contacts and deals. A contact's shows their details, organization, deals and timeline. A deal's shows its details, organization, main contact and timeline.

Deleting asks first, names the record, and gives the numbers affected:

| Deleting | Also deletes | Keeps |
|---|---|---|
| Organization | Nothing | Its contacts and deals, with no organization |
| Contact | Activities logged on them | Their deals, with no main contact |
| Deal | Its activities and stage changes | Its organization and contact |

### Timeline

- The newest entry is first. The form for logging an activity is at the top, ready to type in.
- A contact's timeline includes activities and stage changes from deals where they are the main contact, each labeled with its deal.
- Activities can be edited, deleted and marked done. Stage changes can't be edited.

### Pipeline

- Six columns in stage order. Each card shows the deal's name, organization, value, close date, and a Late label if it applies.
- The board shows the total value and expected revenue of open deals. Each column shows its number of deals, value and expected revenue. Won and Lost show value only.
- A card can be dropped anywhere in a column and stays where it's dropped, including after a refresh. Moving within a column changes only its place.
- A card moved by dragging updates the figures at once. Moves are saved one at a time in the order they were made. If saving fails, the card goes back and a message says so.
- Each column has an Add deal button that starts the deal at that stage. New deals, and deals whose stage changes in a form, go to the top of the column.
- Cards can also be moved with the keyboard, including into empty columns.

### Speed

With 1,000 contacts, 300 organizations and 500 deals, every screen shows its data within a second. Logging a call or adding a deal takes under 30 seconds.

## Design

### Look

The brand skill asks for something clear, trustworthy, modern and practical, with a visible hierarchy, readable spacing and no clutter. The brand takes priority over any general design guidance.

- **Layout:** a sidebar with the five sections, and the page beside it. Designed for 1280 pixels wide and up. Spacing in steps of 4 pixels, with the same page heading, panel and table styles everywhere.
- **Surfaces:** `#F0F4F5` page, white rounded panels with no outline. In dark mode, a `#04232E` page with black panels and cards. No one-edge borders and no decorative gradients.
- **Fonts:** Instrument Sans for text and JetBrains Mono for numbers. They are bundled with the app, so they work offline.
- **Main button:** Sea Green with Midnight text, one per view where possible.
- **Wording:** short, plain labels. Money looks like `$12,500` and dates like `Dec 4, 2026`.

| Use | Color |
|---|---|
| New, Qualified, Proposal, Negotiation | Sea Green, Marigold, Coral, Cerulean |
| Won | Midnight with white text |
| Lost | Sea Mist with Midnight text |
| Lead, Qualified contact, Customer | Marigold, Coral, Sea Green |
| Late and overdue | Raspberry, used for nothing else |

In light mode, darker colors for small text, all at least 4.5:1 on white and on the page background: green `#04795B`, marigold `#8A5A00`, coral `#A8431F`, cerulean `#0D6A89`, raspberry `#B81E46`, secondary text `#4A6B78`. White on Cerulean (4.0:1) and on Raspberry (3.6:1) is below that standard, so those pairs are for large or bold text only.

A badge always has its name in words, because Marigold and Coral are hard to tell apart at a glance. Badges for open stages are a small square of the stage's color beside its name, since small text on Cerulean is hard to read in white or Midnight. Won and Lost badges are filled.

**Charts:**

- The line is Cerulean. The bars and the funnel are Sea Green, with their values printed in Midnight because Sea Green is faint on white. In dark mode the values are printed in Sea Mist, and the line keeps Cerulean, at 4.1:1 or more against the dark surfaces.
- The segmented bar uses the stage colors, with gaps between segments and each stage's name and figures listed below.
- Each chart has one axis at most, light gridlines, and exact figures on hover. The same figures are available as a table.

Every screen has a loading state, an empty state that says what to do next, and an error message that keeps what was typed. Everything works by keyboard, with visible focus.

### Dark mode

- A **Dark mode** switch at the bottom of the sidebar, on every page, turns dark mode on and off. It works by keyboard and says whether it's on. It stays at the bottom of the window while the page scrolls.
- Light mode is the default. The choice is kept in the browser, not the database, so it survives a refresh and a restart. Clearing the browser's data, or using another browser, starts in light mode again.
- If the browser blocks storage, the switch still works until the page is closed, and a message says the choice can't be remembered. A refresh then starts in light mode.
- Each open tab keeps the mode it had until it's refreshed, so switching in one tab doesn't change the others.
- A page opened in dark mode is dark from the first moment, with no flash of light mode.
- Every section follows the mode, including tables, forms, panels, dialogs, menus, messages, badges and charts. So do the parts the browser draws itself, such as date pickers, scrollbars and its own form warnings. Light mode looks exactly as it did before dark mode was added, apart from the switch.
- All colors are tokens in one place, `frontend/src/styles.css`. Each token that changes has a light value and a dark value. Components use the tokens. A fixed brand color is used only where it looks the same in both modes: the Midnight sidebar, the main button, and stage and status fills.

| Use | Light mode | Dark mode |
|---|---|---|
| Page | `#F0F4F5` | `#04232E` |
| Panels, cards, dialogs, side panels | White | Black |
| Menus and select lists | White, with a shadow | `#0B3341`, a step lighter than black, as a shadow doesn't show on black |
| Behind a dialog or side panel | Midnight at 40% | The page color at 85%, so a black dialog stands out the way a panel does |
| Toasts and chart tooltips | Midnight with white text | Sea Mist with Midnight text |
| Pipeline columns, table lines | `#E3EAEC` | `#0B3341` |
| Main text | Midnight `#073B4C` | Sea Mist `#CDD8DB` |
| Secondary text | `#4A6B78` | `#93ABB4` |
| Main button | Sea Green with Midnight text | Sea Green with Midnight text |
| Stage, status and chart colors | The brand colors | The same brand colors |
| Won badge | Midnight with white text | Midnight with white text |
| Lost badge | Sea Mist with Midnight text | Sea Mist with Midnight text |

Small text in dark mode is at least 4.5:1 on black and on the dark page, the same rule as light mode. Sea Green, Marigold and Coral are bright enough to use as they are. Cerulean and Raspberry are lightened for small text: cerulean `#4FB8DC` and raspberry `#F47A96`. White on Cerulean and on Raspberry stays for large or bold text only. Tinted badge backgrounds, such as the ones for Late, Overdue and Today, use dark tints that keep their text at 4.5:1: `#3A1220` for Late and Overdue, `#083545` for Today. `frontend/src/lib/contrast.test.ts` checks every pair against the tokens.

### How it fits together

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

### Data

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
- Foreign keys are enforced, and apply the deletion rules above.
- Each change, with everything that follows from it, is saved in one transaction.
- Tables are created only when the database is new, so any change to them needs a way to upgrade existing data.

### API

| Address | Does |
|---|---|
| `/api/organizations`, `/api/contacts`, `/api/deals` | `GET` lists every record, with linked names and counts. `POST` adds one |
| The same, with `/{id}` | `GET` returns the record with its links and timeline. `PATCH` edits, `DELETE` deletes |
| `POST /api/deals/{id}/move` | Moves a deal to a stage and a place in its column, and returns every deal |
| `POST /api/activities`, and `PATCH` or `DELETE /api/activities/{id}` | Adds, edits, marks done or deletes an activity |
| `GET /api/dashboard` | Every dashboard figure and list |

The backend applies all the rules, so a drag and a form edit behave the same. In a `PATCH` that changes the stage, a probability or close date sent with it replaces the automatic one, except that Won and Lost keep their fixed probabilities. The form always sends the probability and close date it shows. Errors come back in words a form can show. Tables search and sort in the browser, which is fast enough at this size. Website links open only if they start with `http://` or `https://`.

### Starting and resetting

- `npm run dev` installs any missing libraries, starts both servers and prints the address to open. If a port is in use, it says so plainly. The first start needs Node.js, uv and the internet to download the app's libraries. After that the app works offline.
- Sample data is added only when the database is first created, so deleting every record doesn't bring it back.
- `npm run seed` asks for confirmation, then replaces all data with the sample data. `npm run seed -- --yes` skips the question. It works while the app is running.
- Sample data is dated relative to the day it's created: about 25 organizations across several industries, 60 contacts at every status and 80 deals at every stage, with 12 months of won and lost deals, deals due in the months ahead, a few late deals, and overdue and upcoming follow-ups.

## How we know it works

`npm test` runs every backend, frontend and browser test, and fails if any fails. It uses its own ports and database, so it never touches the user's data.

| What | Proof |
|---|---|
| Easy to start | Start from a fresh copy with `npm run dev` and land on a filled dashboard |
| Records | Browser tests add, search, sort, edit and delete each kind, then refresh and restart. A test of the reset |
| Filter and links | Browser tests of the status filter and each record's page |
| Pipeline | Browser tests drag between and within columns, check figures, then refresh. Backend tests cover every stage rule |
| Timeline and follow-ups | Browser tests log an activity, mark a follow-up done and change a stage |
| Dashboard figures | Backend tests compare each figure with a small, known set of data |
| Dark mode | A browser test turns dark mode on, checks the page is dark, reloads and checks it's still dark, then turns it off again. Another blocks storage and checks the message |
| Look | Compare every screen with the chosen mockup and the brand, in both modes. Screenshots of the dashboard and pipeline in each mode |
| Real use | A full walkthrough in Chrome, with no console errors. Every browser test fails on an unexpected console error |
| Speed | Time each screen with the larger data set, and time logging a call and adding a deal by hand |

Passing tests is necessary, but not enough: someone uses every section and action in a real browser before a change is called done.
