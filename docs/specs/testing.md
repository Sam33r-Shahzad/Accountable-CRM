# Spec: How we know it works

The tests and checks that prove the spec holds. Part of the spec: [`docs/spec.md`](../spec.md) is the summary and the index.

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
| Look | Compare every screen with the chosen mockup (`docs/mockups/a-month-by-month.html`) and the brand, in both modes. Screenshots of the dashboard and pipeline in each mode |
| Real use | A full walkthrough in Chrome, with no console errors. Every browser test fails on an unexpected console error |
| Speed | Time each screen with the larger data set, and time logging a call and adding a deal by hand |

Passing tests is necessary, but not enough: someone uses every section and action in a real browser before a change is called done.
