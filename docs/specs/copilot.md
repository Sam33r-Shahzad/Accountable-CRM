# Spec: Copilot

Part of the [spec](../spec.md), which has the summary, the terms, the quality rules and the index of every area file.

## Copilot

The Copilot is a sidebar that can be opened beside any page once signed in. People ask it questions in plain English about the business's records, and it answers by calling tools that read them. It can also change CRM records, but only after the person confirms each change, and it refuses anything that moves money or posts to the books. Every tool it calls shows in the conversation.

### Opening it

- **I1.** Once signed in, a round Copilot button sits at the bottom right of every screen, the pages in N4 included. It isn't in the top bar, so the bar keeps its nine sections and its room at 1280px (N1). Pressing it opens the sidebar, and pressing it again, Close in the sidebar, or Escape while focus is in the sidebar closes it. Focus moves to the question box when the sidebar opens, and back to the button when it closes.
- **I2.** The sidebar sits over the right-hand side of the page, below the top bar. It doesn't block the page: what's beside it can still be read, clicked and typed in, and opening or closing it changes neither the page's address nor what's typed on it. It stays open, with its conversation, as the person moves between pages, and the page beside it keeps working while the Copilot is working on an answer.
- **I3.** Signed out, there's no button and no sidebar, the sign-in screen included. Signing out ends the conversation, and the next person to sign in on that browser starts with none (U5).

### Asking

- **I4.** The question box takes 1 to 2,000 characters, with the spaces at its ends dropped. Enter sends, and Shift+Enter starts a new line. While an answer is on its way, the box keeps what's typed but Send is off, and "Working on it" shows under the last message.
- **I5.** The Copilot answers from the records as they are when it reads them, through the same routes the app's pages read ([Tools](#tools)). It reads before it answers a question about the records, rather than answering from memory, and says when what it found doesn't settle the question.
- **I6.** Answers are plain text. Line breaks and lists are kept as written, and nothing in an answer is read as markup or a link, so a record's name or a note typed by a teammate can't change what the sidebar shows or does.
- **I7.** New conversation, at the top of the sidebar, clears the conversation. A conversation lasts while the browser tab is open, across pages, and goes when the tab is closed or reloaded, or the person signs out. Nothing about it is saved on the backend or in the database.
- **I8.** Under the question box, in muted ink, the sidebar says: "What you ask, and the records used to answer it, are sent to OpenRouter."

### Tools

- **I9.** Each tool is one of the app's own API routes, run on the backend as the signed-in person. So a tool gets the same checks, the same refusals with the same words, the same journal entries posted in the same transaction, and the same added by and last changed by as the page that uses the route (U10). A tool can never do anything the app's own pages can't.
- **I10.** Every tool falls in one of three kinds, decided in the backend's list of tools and nowhere else:

| Kind | What happens | Tools |
|---|---|---|
| Read | Runs at once, with no question asked | Search; read organizations, contacts, deals and products, as a list or one record; one activity; a record's timeline; the dashboard; quotes, invoices and bills, as a list or one; the Money section's figures; the cash flow and a month's expected list; the books' balances, monthly totals, entries and an account's ledger; Profit and loss and the entries behind a figure; either view of Aged balances; the company settings |
| Confirm | Shows what will change and waits for the person to confirm or cancel | Move a deal to another stage; add or edit an organization, a contact or a deal; add or edit an activity, marking a follow-up done included |
| Blocked | Refused by the backend whatever the model or the conversation asks, with words saying the Copilot isn't allowed to and where in the app the person can do it | Mark a bill paid or unpaid; add, edit or delete a bill; record or delete a payment; start, change, issue, void or delete an invoice; add, change, send, accept, decline or copy a quote; add, edit, archive or restore a product; change the company settings; delete any record |

- **I11.** A list tool returns at most 25 rows, narrowed by optional text that a row's name or number must contain, and says how many matched in all, so the model can narrow a search rather than read every row. Each tool's reply to the model is cut at 8,000 characters, and says that it was cut. PDFs and the logo have no tool.
- **I12.** The Copilot calls at most 10 tools for one question. If it needs more, it stops and says it couldn't finish, with what it found so far.

### Seeing what it did

- **I13.** Every tool the Copilot calls shows in the conversation, in the order it was called, between the question and the answer: the tool's plain name, such as "Read deals" or "Move deal stage", and a chip for how it ended: Done, Waiting for you, Cancelled, Blocked or Failed. Opening a tool's row shows what it was asked and what came back, as formatted JSON in JetBrains Mono, cut at 2,000 characters on screen. Where a tool names one record, its row links to that record's page.
- **I14.** A tool that fails, such as a deal that no longer exists or a change the rules refuse, shows Failed with the route's own words, and the model is told the same words, so it can say what went wrong. A route that breaks shows Failed with the app's own "Something went wrong.", and the Copilot carries on.

### Confirming a change

- **I15.** When the Copilot asks to make a change, the conversation shows a card in its place: what will change in words, such as "Move Northwind renewal from Proposal to Negotiation", then each field that will change, with its value now and its value after, and Confirm and Cancel. Nothing changes until Confirm is pressed.
- **I16.** Confirm makes the change through its route as the signed-in person, and the card shows Done, or Failed with the route's words. Cancel changes nothing, the card shows Cancelled, and the model is told the person said no. Either way the Copilot then carries on with its answer.
- **I17.** While a card is waiting, Send is off and the question box says "Confirm or cancel the change first." New conversation cancels it. A card is answered once: pressing Confirm twice, or Confirm on a card from a conversation that has since been cleared, makes one change at most.
- **I18.** After a confirmed change, everything is read again, even if New conversation was pressed while it was on its way, as after any save ([Frontend](frontend.md#frontend)), so the page beside the sidebar shows the change at once. A deal moved through the Copilot ends up as one moved on the Pipeline: the same stage, place at the top of its new column, probability, close date and contact status, by the stage rules (S1).

### When it can't answer

- **I19.** Without `OPENROUTER_API_KEY`, the button is still there, and the sidebar says "The Copilot isn't set up on this copy of Accountable." under its title, with nothing to type in. Everything else in the app works as it does without the Copilot.
- **I20.** When OpenRouter is rate limited, busy or can't be reached, the backend tries again up to 3 times, waiting 1, 2 and then 4 seconds, or as long as OpenRouter asks, up to 10 seconds. Once the tries run out, the sidebar says "The Copilot's model is busy right now. Try again in a minute." with Try again, which sends the same question again. A key OpenRouter refuses gets "The Copilot's OpenRouter key was refused." A conversation too long for the model, or over 1 MB, gets "This conversation is too long. Start a new one." with New conversation. Any other failure gets "The Copilot couldn't answer that." with Try again. In every case the question stays in the conversation, nothing half done is shown as an answer, and the page beside the sidebar carries on working.
- **I21.** If the backend can't be reached, the sidebar shows N5's words, as every screen does.

## Screen

### Copilot button and sidebar

The Copilot button is a 48px circle in Sea Green with lucide-react's message-circle icon in Midnight, in both modes, 24px from the window's right and bottom edges, with a soft shadow. Its label for screen readers is "Open Copilot", and "Close Copilot" while the sidebar is open. It comes after the menu button in the keyboard's order, so Tab reaches it straight from the top bar. Messages at the bottom center never cover it.

The sidebar is 400px wide, from 16px below the top bar to 16px above the window's bottom, 16px in from the right, on the raised surface with a soft shadow, rounded like cards, with no outline. The button sits on its bottom right corner while it's open. At the top are "Copilot" in the heading style, then New conversation and Close, a lucide-react x icon labeled "Close Copilot", at the right. The conversation fills the middle and scrolls on its own, keeping the newest message in view as it arrives unless the person has scrolled up. The question box, Send and I8's line are at the bottom.

With no messages yet, the conversation says "Ask about your deals, contacts, quotes, invoices, bills or books. I can also update CRM records once you confirm." in muted ink, over three example questions as buttons, which send that question when pressed: "Which deals close this month?", "Who owes us money and how late is it?" and "What did we spend on software this year?"

The person's questions sit at the right on a page-background bubble, in ink. The Copilot's answers sit at the left with no bubble, in ink, at body size. Tool rows sit between them, each a single line in muted ink, label size, with lucide-react's wrench icon, the tool's name and its chip, opened and closed with a chevron button, as Radix's collapsible. The chips are Done in Sea Green with Midnight text, Waiting for you in Marigold with Midnight text, Blocked in Raspberry with white text, Failed in Coral with Midnight text, and Cancelled in muted ink with no fill, shaped like the stage chips. JSON inside an opened row is on the page background in JetBrains Mono at label size, and scrolls sideways rather than wrapping.

A change's card is on the page background, rounded like picker lists, with what will change in semibold ink, then each field's name in muted ink with its value now struck through beside its value after, then Confirm as the primary button and Cancel as the secondary. A refused tool's words show under its row in ink.

The sidebar follows dark mode like every panel (L3), and its colors are tokens. Opening and closing slide it 16px in from the right with a fade, over 150ms, and with reduced motion it appears and goes at once (Q3).
