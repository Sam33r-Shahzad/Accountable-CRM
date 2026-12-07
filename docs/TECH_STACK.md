This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres on Supabase, using SQLAlchemy Core with no raw SQL and psycopg as the driver, brings the tables up to date with Alembic migrations as it starts, and fills a new database with the sample data. The tests use SQLite databases of their own.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Supabase provides sign-in (Supabase Auth, email and password, through `@supabase/auth-js` in the browser and checked with PyJWT in the backend) and the database. The app is deployed to Render's free plan as one web service, described in `render.yaml`, where FastAPI serves the built frontend and the API. The settings are `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, in `.env` on this computer.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together, against Supabase
- `npm run dev -- --test` starts them with a fake Supabase sign-in and a throwaway database, for the tests and ui-check
- `npm run build` builds the frontend, and `npm start` runs the built app the way Render does
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the database to the sample data

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own and a fake Supabase sign-in, so running them never changes your data, never reaches Supabase, and needs no secrets.
