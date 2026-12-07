# Spec: How we know it works

The tests and checks that prove the spec holds. Part of the spec: [`docs/spec.md`](../spec.md) is the summary and the index.

`npm test` runs every backend, frontend and browser test, and fails if any fails. It uses its own ports and database, and a fake Supabase sign-in, so it never touches Supabase or anyone's data, whatever `.env` or the shell says. CI needs no secrets. Every backend and frontend unit test runs in under a second.

| What | Proof |
|---|---|
| Easy to start | Start from a fresh copy with `npm run dev -- --test`, sign in as Pat and land on a filled dashboard |
| Sign-in | Backend tests: every API route refuses with no token, an expired one, one from another key, audience or project, and takes the user only from the token. Browser tests: every address shows the sign-in screen signed out, signing in lands on the page asked for, a wrong password and an unreachable sign-in each say so, and an ended session says so |
| Who added and changed | Backend tests for each kind of record, the knock-on changes and a renamed user. Browser tests: a record shows Pat, the sample data shows "Sample data", and Lee's change in another window shows Lee's email to Pat |
| Search | Backend tests find each kind by part of a name in any case, accented letters, wildcards and the limit, the same queries checked by hand on Postgres. Browser tests search by mouse and keyboard, open each kind, show "Nothing matches", and check the top bar stays put while scrolling |
| Migrations | A backend test checks the migrations build exactly the tables the code describes. By hand, the first start against Postgres |
| Records | Browser tests add, search, sort, edit and delete each kind, then refresh and restart. A test of the reset |
| Filter and links | Browser tests of the status filter and each record's page |
| Pipeline | Browser tests drag between and within columns, check figures, then refresh. Backend tests cover every stage rule |
| Timeline and follow-ups | Browser tests log an activity, mark a follow-up done and change a stage |
| Dashboard figures | Backend tests compare each figure with a small, known set of data |
| Theme | Unit tests of reading, saving and applying each choice, and of the script in `index.html`. Browser tests turn the sidebar switch on and off and reload, check a saved System opens as the device is set, that a dark page has no flash of light, that each tab keeps its own until refreshed, blocked storage, the keyboard, and that the switch stays put while the page scrolls |
| User menu | Browser tests of the initials, name and email (and the email for someone with no name), signing out at every address and after a reload, signing out in one tab signing out the other, and the keyboard |
| Look | Compare every screen with the chosen mockup (`docs/mockups/a-month-by-month.html`) and the brand, in both modes. Screenshots of the dashboard and pipeline in each mode |
| Real use | A full walkthrough in Chrome, with no console errors. Every browser test fails on an unexpected console error. Signing in against Supabase by hand, with `npm run dev` and with `npm run build` then `npm start` |
| Speed | Time each screen with the larger data set, and time logging a call and adding a deal by hand |

Passing tests is necessary, but not enough: someone uses every section and action in a real browser before a change is called done.
