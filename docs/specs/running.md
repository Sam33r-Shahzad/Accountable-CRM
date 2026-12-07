# Spec: Starting and resetting

Starting the app, the sample data and resetting it. Part of the spec: [`docs/spec.md`](../spec.md) is the summary and the index.

- `npm run dev` installs any missing libraries, starts both servers and prints the address to open. If a port is in use, it says so plainly. The first start needs Node.js, uv and the internet to download the app's libraries. After that the app works offline.
- Sample data is added only when the database is first created, so deleting every record doesn't bring it back.
- `npm run seed` asks for confirmation, then replaces all data with the sample data. `npm run seed -- --yes` skips the question. It works while the app is running.
- Sample data is dated relative to the day it's created: about 25 organizations across several industries, 60 contacts at every status and 80 deals at every stage, with 12 months of won and lost deals, deals due in the months ahead, a few late deals, and overdue and upcoming follow-ups.
