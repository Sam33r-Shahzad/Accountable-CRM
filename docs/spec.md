# Spec: Accountable

What Accountable is and does today, and how it's built. This is the authority on the product: when code and this spec disagree, one of them is wrong. Each change updates this spec as part of the change.

The spec is in parts. This file is the summary of the whole product. The detail is in one file per area, in `docs/specs/`, listed in the index below. Read this file first, then the area files a change touches.

The technology is in `docs/TECH_STACK.md`. The look follows the brand skill (`.claude/skills/brand/SKILL.md`), with fonts and colors from `docs/BRAND.md`. The dashboard follows `docs/mockups/a-month-by-month.html`.

## Index

| Area | Covers |
|---|---|
| [Signing in](specs/sign-in.md) | Who can sign in, the sign-in screen, staying signed in, and what happens when it fails. |
| [Search](specs/search.md) | The search box in the top bar, which finds any organization, contact or deal by part of its name. |
| [User menu](specs/user-menu.md) | The menu under your initials in the top bar: who you are, and signing out. |
| [Records: organizations, contacts and deals](specs/records.md) | The rules every record follows, who added and changed each one, the Organizations, Contacts and Deals tables, each record's page, and deleting. |
| [Deals: stages, late deals and expected revenue](specs/deals.md) | What happens when a deal's stage changes, and when a deal counts as late. |
| [Dashboard](specs/dashboard.md) | The landing page and how each figure is worked out. |
| [Timeline](specs/timeline.md) | Activities and stage changes on a contact's or deal's page. |
| [Pipeline](specs/pipeline.md) | The board of deal cards, one column per stage. |
| [Look](specs/look.md) | Layout, surfaces, fonts, colors, badges and charts. |
| [Theme](specs/theme.md) | Light or dark, switched at the bottom of the sidebar, how the choice is kept, and the dark colors. |
| [Architecture: how it fits together, data and API](specs/architecture.md) | The servers, the libraries, the tables and the API. |
| [Starting and resetting](specs/running.md) | Starting the app, the sample data and resetting it. |
| [How we know it works](specs/testing.md) | The tests and checks that prove the spec holds. |

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for a small team, sharing one Accountable on the web: a private Salesforce that does the everyday CRM essentials well, and feels sharp, modern and professional.

### Who uses it

- A small sales team, each signing in with their own email and password, every day. They all work on the same organizations, contacts and deals, and each record shows who added it.
- People are added in Supabase's dashboard. Everyone can do everything.
- Supabase keeps the data and signs people in. Render runs the app.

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
- Runs on Render's free plan, at its `onrender.com` address, and needs an internet connection. On this computer, it runs with one command, against the same Supabase.
- Every change is kept across a browser refresh and a restart.
- Light by default, with dark turned on by the **Dark mode** switch at the bottom of the sidebar. Designed for a laptop or desktop screen.
- Not included: roles and permissions; signing up, signing in with Google or a magic link, or resetting a password; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

### Speed

With 1,000 contacts, 300 organizations and 500 deals, every screen shows its data within a second. Logging a call or adding a deal takes under 30 seconds.
