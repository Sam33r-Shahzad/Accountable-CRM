# Intent: copilot

## Problem

Accountable holds the business's sales, billing, bills and books, but every answer means knowing which page holds it and reading it off a table or a chart. A question that crosses areas, such as "which customers with overdue invoices also have open deals?", means opening several pages and putting the answer together by hand. Every change, however small, means finding the record and its form.

## Proposed outcome

A Copilot sidebar can be opened beside any page and closed again without leaving it. People ask it questions in plain English about the business's data: organizations, contacts, deals, activities, products, quotes, invoices and payments, bills, the books and journal, Profit and loss, the Balance sheet and Aged balances. It answers from the records as they are now. It can also make changes through the conversation, such as moving a deal to another stage.

The Copilot works by calling tools, and every tool it calls shows in the conversation: which tool, what it was asked, and what came back, so nobody has to take its word for anything.

What a tool may do depends on how much harm it could do:

- **Reading** runs at once, with no question asked.
- **Changing a record**, such as moving a deal's stage, shows what will change and waits for the person to confirm or cancel. Nothing changes until they confirm.
- **High-risk financial actions**, such as marking a bill paid, are blocked outright. The Copilot says plainly that it isn't allowed to do that, and where in the app the person can do it themselves.

The backend talks to the model through OpenRouter, using `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` from `.env`, with `OPENROUTER_MODEL` defaulting to `openrouter/free`. When OpenRouter is rate limited or fails, the backend retries a few times with a growing wait, then the sidebar says what went wrong in plain words and offers to try again.

## Constraints

- The API key stays on the backend. It is never sent to the browser, logged, or written to the database.
- Every tool goes through the same backend rules as the app's own pages: the same checks, the same refusals with the same words, the same journal entries posted in the same transaction, and the same added by and last changed by. A change made through the Copilot is put down to the signed-in person who confirmed it.
- Which tools are read, confirm or blocked is decided in the backend, not by the model and not by the browser. A blocked tool can't be called, whatever the model asks for or the conversation says.
- The model sees only what the signed-in person could see in the app anyway.
- Without `OPENROUTER_API_KEY` the app works as it does today, and the sidebar says the Copilot isn't set up rather than failing. The local copy still runs without the internet apart from the Copilot.
- No test calls OpenRouter. The tests use a stand-in model that plays back scripted replies and tool calls.
- The sidebar follows the visual design in light and dark mode and meets Q2 and Q3: no console errors, every control reachable by keyboard with a visible focus ring, and motion that respects reduced motion.
- Opening and closing the sidebar doesn't lose what's typed on the page beside it, or the page's address.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Any AI feature outside the sidebar, such as suggestions on record pages or writing emails.
- Voice input, attachments or images in the conversation.
- The Copilot doing anything the app's own pages can't do, or changing the chart of accounts, company settings or teammates.
- Choosing the model from the app. It's set in `.env` only.
- Keeping conversations after the tab is closed, or a list of past ones.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. With a stand-in model, tests prove that a read tool runs without asking, a confirm tool changes nothing until confirmed and nothing when cancelled, and a blocked tool is refused by the backend even when the model asks for it.
3. Every tool call in a conversation shows in the sidebar with what was asked and what came back.
4. A deal moved through the Copilot ends up exactly as one moved on the Pipeline: the same stage, probability and last changed by.
5. A rate limit from OpenRouter is retried, and once the retries run out the sidebar says so and the page beside it carries on working.
6. On a fresh copy with the sample data and a real key, the Copilot answers questions from each area correctly and the sidebar looks like it belongs in the app.

## Decisions

- The Copilot changes CRM records only, each after the person confirms: moving a deal's stage, adding or editing organizations, contacts, deals and activities, and ticking a follow-up done. Everything that moves money or posts to the books is blocked: recording or deleting payments, marking bills paid or unpaid, issuing or voiding invoices, sending, accepting or declining quotes, and deleting any record. Reading covers every area.
- The Copilot is on wherever `OPENROUTER_API_KEY` is set, in the local copy and the shared app alike. The sidebar and the spec say that what's asked, and the records the Copilot reads to answer it, are sent to OpenRouter and the model it picks, so the team chooses a model whose terms suit their real data.
- Conversations aren't kept. One lasts while the browser tab is open, carrying on as the person moves between pages, and goes when the tab is closed or reloaded. Nothing about it is saved in the database, and no migration is needed.
