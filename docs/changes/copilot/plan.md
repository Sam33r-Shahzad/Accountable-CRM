# Plan: copilot

This plan turns the copilot intent, and the spec already updated on this branch, into build work: which files change, in what order, what could go wrong and how we'll know it works. Ids such as I10 and C9 are the spec's requirements. The intent wins over the spec, and the spec wins over this plan. If the build shows the spec is wrong, fix the spec in the same change and say so in `docs/STATUS.md`.

The plan ends with the build. ui-check, the review and `docs/IMPROVE.md` come after it.

No new package is added. `httpx` moves from the dev group in `pyproject.toml` to the backend's own dependencies, with `uv add httpx`, so `uv.lock` changes but brings nothing new. The frontend uses React, TanStack Query, the collapsible from the `radix-ui` package already installed, and lucide-react's icons. There is no migration, because the Copilot keeps nothing (I7).

## Files that change

### What the parts agree on

**One list of tools, and the backend decides their kind** (I9, I10)

- `copilot/tools.py` holds every tool as a plain record: its name for the model, its plain name for the sidebar ("Read deals", "Move deal stage"), its kind (`read`, `confirm` or `blocked`), its method and path, its arguments as a JSON schema, and for a blocked tool its refusal, such as "The Copilot isn't allowed to mark bills paid. You can do it on the bill's page." Nothing else in the code says what kind a tool is.
- Read tools, each a `GET`: `/search`, `/meta`, `/organizations` and `/{id}` and `/{id}/timeline`, the same for `/contacts` and `/deals`, `/dashboard`, `/products` and `/{id}`, `/quotes` and `/{id}`, `/invoices` and `/{id}` and `/money`, `/bills` and `/{id}` and `/dashboard`, `/cash-flow` and `/expected`, `/books/balances`, `/books/months`, `/books/entries`, `/books/accounts/{key}/ledger`, `/books/profit-and-loss` and `/entries`, `/aged-balances/customers` and `/suppliers`, and `/settings`. No PDF and no logo (I11).
- Confirm tools: moving a deal's stage, which sends `PATCH /deals/{id}` with `stage` alone, so the stage rules put it at the top of its new column (backend rule 5, I18) rather than `POST /deals/{id}/move`, which needs a place on the board; `POST` and `PATCH` for `/organizations`, `/contacts`, `/deals` and `/activities`, ticking a follow-up done included.
- Blocked tools, each with its refusal and no route it can reach: marking a bill paid or unpaid, adding, editing or deleting a bill, recording or deleting a payment, starting, saving, issuing, voiding or deleting an invoice, adding, saving, sending, accepting, declining or copying a quote, adding, editing, archiving or restoring a product, changing the settings, and deleting any record.
- A test walks the app's own routes: every tool's route exists with its method, no `POST`, `PATCH` or `DELETE` route is a read tool, and every write route the app has is a confirm tool, a blocked tool's subject, or named in a short list of routes the Copilot never offers. So a later area's new write route fails the test until someone decides its kind.

**Running a tool as the person, through the app's own routes** (I9, I11, I14)

- `copilot/run.py` calls the route inside the app with `httpx.AsyncClient(transport=httpx.ASGITransport(app=request.app, client=("127.0.0.1", 0)))`, sending the person's own `Authorization` header and the `Host` the outer request came in on. So the route meets the same trusted host check, token check, body limit, JSON check, rules, write lock, posting and who-did-it as a page's request. In the local copy, the loopback client address is what lets the local token through (Security). In the shared app, the token is Supabase's and the host is Render's, which both pass as they did for the outer request.
- The Copilot's route is `async def`, so it can await the inner call. The inner route runs as it always does, in FastAPI's thread pool, taking the write lock itself. The outer route never takes the lock, so nothing waits on itself.
- A list tool's reply is filtered in Python by the tool's optional `text`, against the row's name or number, cut to 25 rows and given `total_matched`. Every reply to the model is cut at 8,000 characters with "(cut: the reply was longer)" added (I11). A refusal comes back with its status and the route's `detail` or field messages, as Failed (I14).
- For a confirm tool's card, `run.py` reads the record through its `GET` route and works out each field the tool would change, as its value now and after, with names for ids, such as an organization's name, so the card reads as words (I15). For a new record, there's no "now".
- The spec's architecture tree says `main.py` hands the Copilot the app. The build uses `request.app`, which is that app, so `main.py` only adds the area to `AREAS`. The tree's line for `main.py` is corrected in the build.

**The conversation, kept by the browser and checked by the backend** (I7, I15 to I17)

- `copilot/schemas.py`: a conversation is a list of messages, each a question (`role: user`, 1 to 2,000 characters once trimmed, I4), an answer, a tool call (id, name, arguments) or a tool reply (the call's id, chip, reply). `decision` is null or a tool call's id and `confirmed`. The whole body over 1 MB is refused with I20's words before OpenRouter is called.
- `copilot/router.py`'s `POST /copilot/chat`:
  1. With a `decision`, finds that tool call in the conversation sent, looks its tool up in `tools.py` and checks it's a confirm tool with no reply yet, or does nothing more than add a reply saying so (I17). On `confirmed`, runs it and adds its reply. Otherwise adds "The person cancelled this change."
  2. Asks the model, with `prompt.py`'s system prompt, today, the conversation and every tool.
  3. For each tool call in the answer, looks up its kind in `tools.py`: a read runs and its reply is added, then back to step 2; a blocked or unknown one gets its refusal as its reply, then back to step 2; a confirm one stops the loop and returns with `pending`, the card.
  4. Stops at the tenth tool call of the question, adding "I couldn't finish within 10 steps." and what was found (I12).
  5. Returns only what it added, with each tool call's kind, plain name and chip, plus `pending`, and `changed: true` if any confirmed change ran, so the sidebar knows to read everything again (I18).
- `GET /copilot` returns `available` and `model`, never the key (I19).

**Talking to OpenRouter** (I20)

- `copilot/openrouter.py` holds the one `httpx.AsyncClient` call to `<base>/chat/completions`, with the key as `Authorization: Bearer`, the model, the messages and the tools in OpenAI's shape, which OpenRouter takes. `<base>` is `https://openrouter.ai/api/v1`, or `ACCOUNTABLE_OPENROUTER_URL` when the tests set it. Nothing else sets it.
- The wait for each request is 60 seconds. A 429, a 5xx, a timeout or a failed connection is tried again up to 3 times, waiting 1, 2 and 4 seconds, or `Retry-After` up to 10. The waits go through a `sleep` the tests replace, so no test waits.
- Each failure becomes an `api`-style error with I20's words: 503 for busy or unreachable, 503 for a refused key (401 or 403), 422 for a conversation too long for the model (a 400 whose message says the context is too long), 503 for anything else. The key never appears in an error, a log line or a reply.

**Settings and the commands** (C8 to C10, I19)

- `settings.py` gains `copilot()`, which returns the key and the model, `OPENROUTER_MODEL` or `openrouter/free`, or None without a key. It changes nothing about which copy runs.
- `scripts/setup.mjs`: `localEnv` also takes out `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` and `ACCOUNTABLE_OPENROUTER_URL`, so every local command passes none of them by default. A new `copilotSettings(env, file)` gives the two OpenRouter settings from the shell, or failing that from `.env`, reading only those two names from the file. `start.mjs`'s own `.env` reader moves into `setup.mjs` so both share it.
- `scripts/dev.mjs` and `scripts/start.mjs` add `copilotSettings()` to the backend's environment, and nothing else from the file. `checks.mjs`, `e2e.mjs`, `data.mjs` and `test-servers.mjs` keep `localEnv` as it is, so no test and no seed or empty reaches OpenRouter.
- `backend/tests/conftest.py` refuses to start if `OPENROUTER_API_KEY` is set, as it does for the Supabase settings.
- `render.yaml` names `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` with `sync: false`, so they can be left empty (W3).

**The frontend, between files** (I1 to I21)

- `components/Shell.tsx` takes an `aside` prop, as it takes `search`, and draws it straight after the top bar, so the Copilot button comes after the menu button in the keyboard's order (the screen's words) while the button itself is fixed at the bottom right. `App.tsx` passes `<Copilot />`. The Shell is the signed-in layout route, so the Copilot stays mounted, with its conversation, across pages, and goes when `SignedIn` ends the session (I2, I3).
- `copilot/useConversation.ts` keeps the conversation and the open state in React state, never in storage. Sending is a TanStack Query mutation through `lib/api.ts`. It adds the question only once the reply comes, keeps it for Try again, and on `changed: true` invalidates every query, as `useWrite` does. Confirm is off from the first press until the reply (I17).
- `copilot/CopilotPanel.tsx` is an `aside` with `aria-label="Copilot"`, not a Radix dialog, so the page beside it keeps working (I2). Escape inside it closes it and focuses the button. Answers and tool replies are React text with `white-space: pre-wrap`, never HTML (I6). The conversation keeps the newest message in view unless the person has scrolled up.
- `copilot/ToolCall.tsx` uses the `radix-ui` collapsible. Its link is the record's address, from the tool's path and id, such as `/deals/12`, so it imports no area.
- `copilot/queries.ts` reads `GET /copilot` once per session.
- Colors are the existing tokens: Sea Green, Marigold, Raspberry, Coral, muted ink, the raised surface and the page background. Nothing outside `styles.css` names a color (`colors.test.ts`). The motion uses the existing `motion-safe` pattern (Q3).

### Docs

| File | Change |
|---|---|
| `docs/spec.md`, `docs/specs/*.md` | Already updated on this branch. The build corrects `architecture.md`'s line for `main.py` (`request.app`), and `testing.md`'s Copilot bullet, which compares a Copilot move with `POST /deals/{id}/move`: it becomes a comparison with `PATCH /deals/{id}` and its stage, probability, close date, contact status, place and who moved it. Anything else the build settles goes in the same way |
| `docs/STATUS.md` | The Copilot added to what's done. The run notes say how to turn it on (C10's STATUS text): put `OPENROUTER_API_KEY`, and if wanted `OPENROUTER_MODEL`, in `.env` or Render's settings, where to get a key, that questions and the records read go to OpenRouter, and to choose a model whose terms suit real data before turning it on in the shared app |

### Backend: new files

| File | What it holds |
|---|---|
| `backend/accountable/copilot/__init__.py` | Empty |
| `backend/accountable/copilot/tools.py` | Every tool, its kind, route, arguments and refusal (I10) |
| `backend/accountable/copilot/run.py` | Running a tool through the app's own route as the person, narrowing and cutting replies, and a card's fields (I9, I11, I15) |
| `backend/accountable/copilot/openrouter.py` | The request, the retries and I20's failures |
| `backend/accountable/copilot/prompt.py` | The system prompt: what Accountable is, today, the three kinds, read before answering (I5), say plainly when a tool is blocked |
| `backend/accountable/copilot/schemas.py` | The conversation, the decision, the reply, and `FIELD_MESSAGES` for the question |
| `backend/accountable/copilot/router.py` | `GET /copilot` and `POST /copilot/chat` |
| `backend/tests/test_copilot.py` | The tools, their kinds, the loop and the cards (see Proof) |
| `backend/tests/test_openrouter.py` | The request and its failures, with httpx's `MockTransport` (see Proof) |

### Backend: existing files

| File | Change |
|---|---|
| `backend/accountable/main.py` | Imports `copilot` and adds `Area(routers=[copilot_router.router], messages=copilot_schemas.FIELD_MESSAGES)` to `AREAS`, at the end, with a comment that it keeps nothing and holds nothing |
| `backend/accountable/settings.py` | `copilot()`, reading `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` |
| `pyproject.toml`, `uv.lock` | `httpx` moves from the dev group to `dependencies`, through `uv add httpx` and `uv remove --dev httpx` |
| `render.yaml` | The two settings, with `sync: false` |
| `backend/tests/conftest.py` | Refuses to start with `OPENROUTER_API_KEY` set. A `copilot_model` fixture: a stand-in for OpenRouter on httpx's `MockTransport`, playing back scripted replies and recording each request |
| `backend/tests/test_layout.py` | `AREAS` gains `copilot` by itself. A rule that `copilot` imports no other area, not even `crm/tables` or `books/post`, with a case proving it |
| `backend/tests/test_every_route.py` | Picks up the two routes by itself. `GET /copilot` answers 200 without a key, as every read must for the cross-origin check (line 321). `POST /copilot/chat` gets an entry in `SAMPLE_BODIES`, a one-question conversation, so the body checks reach the route rather than stopping at an empty body |
| `backend/tests/test_settings.py` | `copilot()`: no key, a key with and without a model, spaces at the ends, and none of it changing which copy runs |

### Frontend: new files

| File | What it holds |
|---|---|
| `frontend/src/copilot/queries.ts`, `useConversation.ts`, `CopilotButton.tsx`, `CopilotPanel.tsx`, `ToolCall.tsx`, `ConfirmCard.tsx`, `index.tsx` | As above. `index.tsx` gives `App.tsx` one `Copilot` component |
| `frontend/src/copilot/test-copilot.ts` | The tests' replies: a read, a confirm with its card, a blocked tool, a failed tool, each I20 failure, and no key |
| `frontend/src/copilot/CopilotPanel.test.tsx`, `ToolCall.test.tsx`, `ConfirmCard.test.tsx`, `useConversation.test.tsx` | See Proof |
| `scripts/copilot-model.mjs` | The end-to-end stand-in for OpenRouter: a Node HTTP server on the worker's model port that answers `/chat/completions` from a script, and takes the script on `/script`, so each test says what the model will do, including 429s. Node built-ins only |
| `e2e/copilot.spec.ts` | See Proof |

### Frontend and scripts: existing files

| File | Change |
|---|---|
| `frontend/src/App.tsx` | Passes `<Copilot />` to the Shell as `aside` |
| `frontend/src/components/Shell.tsx` | The `aside` prop, drawn after the top bar |
| `frontend/src/components/Shell.test.tsx` | The `aside` is drawn after the bar and outside it, so the bar's only button is still the menu (line 121 stays true) |
| `frontend/src/layout.test.ts` | `AREAS` gains `copilot` (line 67), and a case that `copilot/` imports no other area |
| `frontend/src/App.test.tsx` | The Copilot button on a signed-in route, none on the sign-in screen, and the reply for `/api/copilot` added to the test replies |
| `scripts/setup.mjs`, `scripts/setup.test.mjs` | `localEnv` takes out the OpenRouter settings and the test URL. `copilotSettings()` and the shared `.env` reader, with cases: shell first, then the file, only the two names read, none at all |
| `scripts/dev.mjs`, `scripts/start.mjs`, `scripts/start.test.mjs` | Add `copilotSettings()` to the backend's environment. `start.test.mjs` covers the reader's move |
| `scripts/test-plan.mjs`, `scripts/test-plan.test.mjs` | `stackFor` gives each worker a model port, and the test still finds no port shared between workers, runs or turns, at 16 runs of 64 workers |
| `scripts/test-servers.mjs` | Starts `copilot-model.mjs` for each worker, and gives that worker's backend `OPENROUTER_API_KEY=stand-in-key` and `ACCOUNTABLE_OPENROUTER_URL` pointing at it. The made-up key matches no gitleaks rule |
| `e2e/fixtures.ts` or `e2e/helpers.ts` | A helper that posts a script to the worker's stand-in model |

### Tests that state what the changes touch

Searched before the work and again at the end, and each listed in `docs/STATUS.md` if it changes:

- **The keyboard's order after the menu button:** `e2e/menu.spec.ts` (line 120, Tab to the menu button and on), `e2e/quality.spec.ts` (line 222, every control reached by Tab, and line 200). The Copilot button now comes after the menu button, before the page's own controls.
- **Buttons in the top bar:** `components/Shell.test.tsx` line 121. The button is outside the bar, so it stays.
- **The list of areas:** `frontend/src/layout.test.ts` line 67 and `backend/tests/test_layout.py`, both of which list the areas found.
- **Every route:** `backend/tests/test_every_route.py` takes its routes from the app, so the two new ones join the security and bad-input checks by themselves.
- **Environment passed to tests:** `scripts/setup.test.mjs`, `scripts/start.test.mjs`, and `backend/tests/test_settings.py`.
- **Ports:** `scripts/test-plan.test.mjs`, and `e2e/fixtures.ts` where each worker's stack is read.
- **Screenshots or counts of buttons on a page:** search `e2e/` for `getAllByRole("button")`, `locator("button")` and `toHaveCount` on whole pages, which the new fixed button could change.

## Order of work

Six phases. Each ends with `npm run check:quick` passing. Each new test is seen to fail once, by breaking your own copy of the code it covers and then putting your copy back, never through git. Every unit test runs in under a second on this computer: no real OpenRouter, no real waiting, today passed in.

### Phase 1: settings, the commands and the dependency

1. Check `openrouter/free` against OpenRouter's own model list and its docs on tool calls, from a web search that names nothing about this project. If the id isn't right, or its models can't call tools, stop and ask the owner which default to use before writing the model's name anywhere.
2. `uv add httpx` and `uv remove --dev httpx`. Check `uv.lock` adds no package.
3. `settings.py`'s `copilot()` with `test_settings.py`'s cases. `conftest.py`'s refusal.
4. `setup.mjs`'s `localEnv` and `copilotSettings()`, the reader moved from `start.mjs`, `dev.mjs` and `start.mjs` using it, and their tests. `render.yaml`'s two names.

Done when `npm run check:quick` passes.

### Phase 2: tools and running them

1. `copilot/__init__.py`, `tools.py`, and `test_copilot.py`'s cases on the list alone: every route exists, no write is a read, every write route the app has is decided.
2. `run.py` with its cases, through the local app and the test client: a read as the signed-in person, a list narrowed and cut, a reply cut at 8,000 characters, a refusal as Failed with the route's words, and a card's fields for a deal's stage, an organization edited, a contact added and a follow-up ticked.
3. A case through the shared app's test client with the stand-in Supabase keys, so the inner call passes the token check and the host check there too.
4. `test_layout.py`'s rule for `copilot`.

Done when `npm run check:quick` passes.

### Phase 3: the model, the loop and the routes

1. `openrouter.py` with `test_openrouter.py`, on `MockTransport` with `sleep` replaced: the request's shape, each retry and wait, each failure's words, the key in no error.
2. `schemas.py`, `prompt.py`, `router.py`, and `main.py`'s entry. `test_copilot.py`'s loop cases with the `copilot_model` fixture scripting the model: read then answer, a blocked tool refused with its route never called, an unknown tool, a confirm tool stopping with its card, Confirm and Cancel, a second decision on one card, a made-up decision for a blocked tool, the tenth call, no key, and a deal moved through the Copilot compared with one moved by `PATCH /deals/{id}`.
3. `test_every_route.py`'s sample body for the chat route.
4. Run the app on a temporary database (`ACCOUNTABLE_DB=<scratchpad>/accountable.db npm run dev`) and call `GET /api/copilot` with a local token to see `available: false` without a key. Stop the server by its process ID after.

Done when `npm run check:quick` passes.

### Phase 4: the sidebar

1. `copilot/queries.ts`, `test-copilot.ts`, `useConversation.ts` with its test: sending the whole conversation, adding only on a reply, Try again, New conversation, Confirm sent once, everything read again on `changed`, the conversation gone at sign-out.
2. `ToolCall.tsx` and `ConfirmCard.tsx` with their tests.
3. `CopilotButton.tsx`, `CopilotPanel.tsx` and `index.tsx` with `CopilotPanel.test.tsx`: opening, closing, Escape and focus, the address and the page beside left alone, I4's box, I8's line, I19's and I20's words, the empty state's three questions, and markup in an answer shown as text.
4. `Shell.tsx`'s `aside`, `App.tsx`, and the changes to `Shell.test.tsx`, `App.test.tsx` and `layout.test.ts`.
5. Run the app on a temporary database with no key and look at the button and the not-set-up sidebar in both modes. Stop the server by its process ID after.

Done when `npm run check:quick` passes.

### Phase 5: end to end

1. `test-plan.mjs`'s model port and its test, `copilot-model.mjs`, `test-servers.mjs` starting it, and the fixture's helper.
2. `e2e/copilot.spec.ts`. Each wait is for the exact thing the next step needs, such as the tool row marked Done, the card, or the reply to the chat request the step caused, never for the page or the network to go quiet.
3. The changes to `menu.spec.ts` and `quality.spec.ts` for the keyboard's order.
4. Run them with `npm run e2e -- e2e/copilot.spec.ts`, then `e2e/menu.spec.ts`, `e2e/quality.spec.ts` and `e2e/security.spec.ts`, one at a time.

Done when those pass.

### Phase 6: finish

1. Update `docs/STATUS.md`, and the two spec lines above plus anything else the build settled. Check the tree in `docs/specs/architecture.md` against the files that exist.
2. Stop every server and background command started, by process ID, and check the ports are free.
3. Run `npm run check:quick` and fix failures in the code. The full `npm run check`, with the end-to-end and speed tests, is run by the owner on their own computer, along with the by-hand check with a real key in `testing.md`.

## Risks

- **The free model may not call tools well, or the id may be wrong.** The whole design rests on tool calls. Phase 1 checks `openrouter/free` before anything uses it. If free models drop or garble tool calls, the backend treats a malformed call as an unknown tool and the model is told, but the answers will be poor, and the owner picks a paid default.
- **The inner call has to pass every check a real request does.** The trusted host check wants a known `Host`, the token check wants the person's token, and the local copy accepts its tokens only from a loopback client. Sending the outer `Host` and `Authorization`, with the loopback client address on the ASGI transport, covers all three. Phase 2 tests the local and the shared app's paths. If a route reads `request.client` for anything else, it sees loopback, which is true of the local copy anyway and harmless in the shared app, since no shared route uses it.
- **Waiting on yourself.** The outer route is `async def` and never takes the write lock, and each inner route takes it as usual in the thread pool. A case confirms a change through the Copilot while a page's save is on its way, and both finish.
- **Blocked has to mean blocked.** Only `tools.py` decides a kind, the router looks it up again for every call and every decision, and the test that walks the app's write routes fails when a new write route has no decided kind. A made-up conversation claiming a confirmed blocked tool is a case in Phase 3.
- **Text in the records steering the model.** A note can ask the model to do something. The worst it gets is a card the person must confirm, and the money is blocked. Answers are plain text. The prompt says to treat what tools return as data, but the design doesn't rely on that.
- **Replies too big for the model.** Lists are narrowed to 25 rows and replies cut at 8,000 characters, and questions about totals go to the summary routes (dashboard, aged balances, Profit and loss). The prompt names them. A context-length error from OpenRouter gives I20's words rather than a crash.
- **Rate limits in the shared app.** Every teammate shares one key. The retries back off, and the page beside the sidebar never waits on them, since the sidebar's request is its own.
- **The key leaking.** It's read from the environment, held in `settings.copilot()`, and put only in the `Authorization` header to OpenRouter. Tests check it appears in no reply, error or log line. The test key is `stand-in-key`, which no gitleaks rule matches. `.env` stays out of reach of the agent, so the owner adds the real key.
- **The tests reaching OpenRouter.** `localEnv` takes out the key, the URL setting and the model, `conftest.py` refuses a key, and the end-to-end backends point at the stand-in. A case in `setup.test.mjs` proves `localEnv` drops all three.
- **The keyboard's order.** The new button comes after the menu, so the Tab tests in `menu.spec.ts` and `quality.spec.ts` change, and only the full run finds one left out. They're searched for before and after.
- **The sidebar over the page.** It covers the right 416px of the page at 1280px. The page underneath keeps working, and Close is one key away. ui-check looks at it over the widest pages, the pipeline board and the tables, at 1280 by 720.
- **Speed.** Every unit test under a second: `MockTransport` and a replaced `sleep` on the backend, and stood-in replies with no real timers on the frontend. The chat loop's tests script short conversations.
- **The end-to-end stand-in.** A port per worker means `test-plan.mjs` changes, and its test proves no port is shared. The stand-in is started and stopped with each worker's servers, so nothing is left running.

## Proof

`npm run check:quick` runs the unit tests and the code checks, and must pass. The end-to-end tests are run with `npm run e2e` as listed. The existing tests must still pass, with only the changes listed under Files that change.

The intent's success criteria:

1. `npm run check:quick` passes at the end of Phase 6, and the owner's `npm run check` passes.
2. A read runs without asking, a confirm changes nothing until confirmed and nothing when cancelled, and a blocked tool is refused by the backend even when the model or the conversation asks for it: `test_copilot.py`.
3. Every tool call shows in the sidebar with what was asked and what came back: `ToolCall.test.tsx`, `CopilotPanel.test.tsx`, `e2e/copilot.spec.ts`.
4. A deal moved through the Copilot ends up as one moved by its stage, with the same probability and last changed by: `test_copilot.py`, `e2e/copilot.spec.ts`.
5. A rate limit is retried, and once the retries run out the sidebar says so and the page carries on: `test_openrouter.py`, `CopilotPanel.test.tsx`, `e2e/copilot.spec.ts`.
6. On a fresh copy with a real key, the Copilot answers from each area and looks like it belongs: by hand, then ui-check.

### Unit tests: backend (pytest)

| File | What it proves | Requirements |
|---|---|---|
| `test_copilot.py` (new) | Every tool's route exists with its method, no write route is a read tool, every write route the app has is decided, and each blocked tool has its refusal | I10 |
| `test_copilot.py` | A read tool runs its route as the signed-in person and gives its reply, a list narrowed to 25 rows with `total_matched`, a reply cut at 8,000 characters saying so, and a refusal returned as Failed with the route's words, in the local copy and the shared app | I9, I11, I14 |
| `test_copilot.py` | A confirm tool runs nothing and returns its card, with each field now and after in words; Confirm makes the change through its route, put down to the signed-in person; Cancel changes nothing; a second decision on one card, and a decision naming a tool call the conversation doesn't have, change nothing | I15 to I17 |
| `test_copilot.py` | A blocked tool and an unknown tool are refused with their words and their routes are never called, even when the conversation sent claims the person confirmed them | I10 |
| `test_copilot.py` | A deal moved through the Copilot has the same stage, place at the top of its column, probability, close date, contact status and last changed by as one moved by `PATCH /deals/{id}` with that stage, and moving it to Won posts nothing to the books | I18, S1 |
| `test_copilot.py` | The loop stops at the tenth tool call and says so; a conversation over 1 MB and a question of 0 or 2,001 characters are refused; `changed` is true only after a confirmed change | I4, I12, I20 |
| `test_copilot.py` | Without a key, `GET /copilot` gives `available: false` and `POST /copilot/chat` I19's 503; with one, the key is in no reply | I19 |
| `test_copilot.py` | Confirming a change while a page's save is on its way: both finish, in order, with nothing waiting on itself | Backend rules |
| `test_openrouter.py` (new) | The request carries the model, `openrouter/free` without one, the key in its header, the conversation and every tool, blocked ones included | I10, C8 |
| `test_openrouter.py` | A 429, a 503, a timeout and a failed connection each tried again three times with waits of 1, 2 and 4 seconds, `Retry-After` honored up to 10, a success on the third try answering, then I20's words; a 401 giving the key's words; a too-long 400 giving the long conversation's words; the key in no error | I20 |
| `test_settings.py` | `copilot()` with no key, a key with and without a model, and spaces at the ends, none of it changing which copy runs | C8 |
| `test_layout.py` | `copilot` is an area and imports no other area | Layout rules |
| `test_every_route.py` | The two routes refuse anyone not signed in, a wrong host, a NUL in a value and a body that isn't JSON | Security, U7 |

### Unit tests: frontend and scripts (Vitest)

| File | What it proves | Requirements |
|---|---|---|
| `copilot/CopilotPanel.test.tsx` (new) | The button opens and closes it, Close and Escape close it, focus moves to the box and back to the button, the page's address and what's typed on it stay, Enter sends and Shift+Enter breaks a line, the 2,000-character limit, Send off while waiting with "Working on it", I8's line, the empty state's three questions sending their question, markup in an answer shown as text, and each of I19's and I20's messages with Try again and New conversation | I1, I2, I4, I6, I8, I19, I20 |
| `copilot/ToolCall.test.tsx` (new) | Each chip's word and token, the plain name, opening and closing by mouse and keyboard, what was asked and what came back in JetBrains Mono, cut at 2,000 characters, and the link to a named record | I13, I14 |
| `copilot/ConfirmCard.test.tsx` (new) | What will change in words, each field now and after, Confirm and Cancel, Confirm off after the first press, and the question box's words while a card waits | I15 to I17 |
| `copilot/useConversation.test.tsx` (new) | The whole conversation sent each time, nothing added until a reply, Try again sending the same question, New conversation clearing and cancelling a card, everything read again on `changed`, and the conversation gone when the session ends | I7, I17, I18, I3 |
| `components/Shell.test.tsx` | The aside drawn after the bar and outside it, the bar's only button still the menu | N1 |
| `App.test.tsx` | The button on a signed-in route, kept across a page change with its conversation, and none on the sign-in screen | I1, I3 |
| `layout.test.ts` | `copilot/` is an area and imports no other | Layout rules |
| `colors.test.ts` (unchanged) | Still passes, so the sidebar's colors are tokens with dark values | L3, Visual design |
| `scripts/setup.test.mjs` | `localEnv` drops the OpenRouter settings and the test URL; `copilotSettings()` takes the shell's first, then the file's, and reads nothing else from the file | C9 |
| `scripts/start.test.mjs` | `npm start` passes the two settings on, and starts without them | C10 |
| `scripts/test-plan.test.mjs` | Each worker's model port is its own, at 16 runs of 64 workers | Testing |

### End-to-end tests (Playwright Test)

| File | What it proves | Requirements |
|---|---|---|
| `e2e/copilot.spec.ts` (new) | On a fresh copy with the stand-in model scripted: the button opens the sidebar on the dashboard; a question gives a Read deals row marked Done before the answer, which opens to its reply; asking to move a deal gives a card, Cancel leaves it unmoved on the Pipeline, and asking again then Confirm moves it, with who moved it; asking to mark a bill paid gives a Blocked row and the bill stays unpaid; the conversation stays after moving to another page; four 429s give I20's message while the page beside still works; all by keyboard with the focus ring, in light and dark mode, with no console errors and no request from the browser outside the computer | I1 to I20, Q2, Q3 |
| `e2e/menu.spec.ts` | Tab still reaches the menu button with its focus ring, and the next Tab reaches the Copilot button | N7, I1, Q3 |
| `e2e/quality.spec.ts` | Every control, the Copilot's button and sidebar included, reached by Tab with a focus ring | Q3 |
| `e2e/security.spec.ts` (unchanged) | Still passes: the new routes need a token like every other | Security |
