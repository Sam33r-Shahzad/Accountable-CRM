import { act, screen, waitFor, within } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router";
import { describe, expect, it } from "vitest";

import { SENT_TO_OPENROUTER } from "./queries";
import { holdSaves, mockApi, renderApp, user } from "../test-utils";
import { Copilot } from ".";
import { PANEL_ID } from "./CopilotButton";
import { CONFIRM_FIRST, EMPTY, EXAMPLES } from "./CopilotPanel";
import {
  BLOCKED_REPLY,
  BLOCKED_WORDS,
  CANCELLED_REPLY,
  CONFIRMED_REPLY,
  CONFIRM_REPLY,
  FAILED_REPLY,
  FAILURES,
  NOT_SET_UP_REPLY,
  READ_REPLY,
  SET_UP,
  answered,
  reply,
} from "./test-copilot";
import type { ChatReply } from "./queries";

type Answer = ChatReply | { status: number; body: unknown };

function Address() {
  return <p data-testid="address">{useLocation().pathname}</p>;
}

function openApp({ status = SET_UP as unknown, answers = [] as Answer[] } = {}) {
  const calls = mockApi({
    "GET /copilot": status,
    "POST /copilot/chat": () => {
      const next = answers.shift();
      if (next === undefined) throw new Error("No more answers in the test");
      return "status" in next ? next : { body: next };
    },
  });
  renderApp(
    <Routes>
      <Route
        path="*"
        element={
          <>
            <input aria-label="A field on the page" />
            <Address />
            <Copilot />
          </>
        }
      />
    </Routes>,
  );
  return () => calls.filter(({ path }) => path === "/copilot/chat").map(({ body }) => body);
}

/** The round button, which controls the sidebar, as the sidebar's own Close doesn't. */
const button = () => document.querySelector<HTMLButtonElement>(`[aria-controls="${PANEL_ID}"]`)!;
/** Found by its id, since a hidden element has no name to find it by. */
const sidebar = () => document.getElementById(PANEL_ID)!;
const box = () => screen.findByRole("textbox", { name: "Ask the Copilot" });
const conversation = () => within(screen.getByRole("log", { name: "Conversation" }));

async function openSidebar() {
  await user().click(screen.getByRole("button", { name: "Open Copilot" }));
  return box();
}

async function ask(question: string) {
  await user().type(await box(), `${question}{Enter}`);
}

describe("the Copilot's button and sidebar", () => {
  it("opens with the button, moving focus to the box, and closes with it, moving focus back", async () => {
    openApp();
    expect(sidebar().getAttribute("aria-hidden")).toBe("true");
    expect(button().getAttribute("aria-expanded")).toBe("false");

    const question = await openSidebar();

    expect(sidebar().getAttribute("aria-hidden")).toBe("false");
    expect(screen.getByRole("complementary", { name: "Copilot" })).toBe(sidebar());
    expect(button().getAttribute("aria-label")).toBe("Close Copilot");
    await waitFor(() => expect(document.activeElement).toBe(question));
    await user().click(button());
    expect(sidebar().getAttribute("aria-hidden")).toBe("true");
    expect(sidebar().hasAttribute("inert")).toBe(true);
    expect(document.activeElement).toBe(button());
  });

  it.each([
    ["Close", async () => user().click(within(sidebar()).getByRole("button", { name: "Close Copilot" }))],
    ["Escape", async () => user().keyboard("{Escape}")],
  ])("closes with %s, putting focus back on the button", async (_way, close) => {
    openApp();
    await openSidebar();
    await close();
    expect(sidebar().getAttribute("aria-hidden")).toBe("true");
    expect(document.activeElement).toBe(button());
  });

  it("leaves the page's address and what's typed on it alone, and keeps what's typed in the box", async () => {
    openApp();
    await user().type(screen.getByRole("textbox", { name: "A field on the page" }), "Half a note");
    const address = screen.getByTestId("address").textContent;

    await user().type(await openSidebar(), "Which deals");
    await user().click(button());
    await user().click(button());

    expect((screen.getByRole("textbox", { name: "A field on the page" }) as HTMLInputElement).value).toBe(
      "Half a note",
    );
    expect(screen.getByTestId("address").textContent).toBe(address);
    expect(((await box()) as HTMLTextAreaElement).value).toBe("Which deals");
  });

  it("says what's sent to OpenRouter under the box, and takes up to 2,000 characters", async () => {
    openApp();
    const question = await openSidebar();
    expect(within(sidebar()).getByText(SENT_TO_OPENROUTER).className).toContain("text-muted");
    expect(question.getAttribute("maxlength")).toBe("2000");
    await user().type(question, "   ");
    expect(screen.getByRole("button", { name: "Send" }).hasAttribute("disabled")).toBe(true);
  });

  it("starts with what it can do and three example questions, each sending its question", async () => {
    const sent = openApp({ answers: [reply([answered("Two deals close this month.")])] });
    await openSidebar();
    expect(conversation().getByText(EMPTY)).toBeTruthy();
    const examples = conversation().getAllByRole("button");
    expect(examples.map((example) => example.textContent)).toEqual(EXAMPLES);

    await user().click(examples[0]);

    expect(await conversation().findByText("Two deals close this month.")).toBeTruthy();
    expect(sent()).toEqual([{ messages: [{ role: "user", content: EXAMPLES[0] }], decision: null }]);
    expect(conversation().queryByText(EMPTY)).toBeNull();
  });

  it("sends on Enter, starts a new line on Shift+Enter, and empties the box once sent", async () => {
    const sent = openApp({ answers: [READ_REPLY] });
    const question = await openSidebar();
    await user().type(question, "First line{Shift>}{Enter}{/Shift}second line");
    expect((question as HTMLTextAreaElement).value).toBe("First line\nsecond line");
    await user().keyboard("{Enter}");
    await conversation().findByText("Northwind renewal closes on Nov 20.");
    expect(sent()[0]).toEqual({ messages: [{ role: "user", content: "First line\nsecond line" }], decision: null });
    expect((question as HTMLTextAreaElement).value).toBe("");
  });

  it("turns Send off and says Working on it while an answer is on its way, keeping what's typed", async () => {
    openApp({ answers: [READ_REPLY] });
    await openSidebar();
    const release = holdSaves();
    await ask("When does Northwind close?");
    await user().type(await box(), "Next question");

    expect(await conversation().findByText("Working on it")).toBeTruthy();
    expect(conversation().getByText("When does Northwind close?")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Send" }).hasAttribute("disabled")).toBe(true);
    await user().keyboard("{Enter}");
    expect(((await box()) as HTMLTextAreaElement).value).toBe("Next question");

    act(() => release());
    await conversation().findByText("Northwind renewal closes on Nov 20.");
    expect(conversation().queryByText("Working on it")).toBeNull();
  });

  it("shows each tool between the question and the answer, in order", async () => {
    openApp({ answers: [READ_REPLY] });
    await openSidebar();
    await ask("When does Northwind close?");
    const answer = await conversation().findByText("Northwind renewal closes on Nov 20.");
    const tools = conversation().getByRole("list", { name: "Tools used" });
    const question = conversation().getByText("When does Northwind close?");
    expect(question.compareDocumentPosition(tools) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(tools.compareDocumentPosition(answer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(tools).getByRole("link", { name: "Read a deal" })).toBeTruthy();
    expect(within(tools).getByText("Done")).toBeTruthy();
  });

  it.each([
    ["blocked", BLOCKED_REPLY, "Blocked", BLOCKED_WORDS],
    ["failed", FAILED_REPLY, "Failed", "Deal not found"],
  ])("shows a %s tool with its chip and its words", async (_kind, answer, chip, words) => {
    openApp({ answers: [answer] });
    await openSidebar();
    await ask("Do it.");
    const tools = await conversation().findByRole("list", { name: "Tools used" });
    expect(within(tools).getByText(chip)).toBeTruthy();
    expect(within(tools).getByText(words)).toBeTruthy();
  });

  it("shows markup in an answer as the text it is", async () => {
    const tricky = '<b>Bold</b> <a href="https://evil.example">link</a> **stars**\n- a list';
    openApp({ answers: [reply([answered(tricky)])] });
    await openSidebar();
    await ask("Anything?");
    const answer = await conversation().findByText((_, element) => element?.textContent === tricky);
    expect(answer.querySelector("b, a")).toBeNull();
    expect(answer.className).toContain("whitespace-pre-wrap");
  });

  it("waits for a change to be confirmed, with Send off and the box saying so, then shows it Done", async () => {
    const sent = openApp({ answers: [CONFIRM_REPLY, CONFIRMED_REPLY] });
    await openSidebar();
    await ask("Move Northwind to Negotiation.");

    const card = await conversation().findByRole("region", { name: "Move deal stage" });
    expect(conversation().getByText("Waiting for you")).toBeTruthy();
    expect(within(card).getByText("Move Northwind renewal from Proposal to Negotiation")).toBeTruthy();
    expect((await box()).getAttribute("placeholder")).toBe(CONFIRM_FIRST);
    await user().type(await box(), "Something else");
    expect(screen.getByRole("button", { name: "Send" }).hasAttribute("disabled")).toBe(true);

    await user().click(within(card).getByRole("button", { name: "Confirm" }));

    expect(await conversation().findByText("Moved it to Negotiation.")).toBeTruthy();
    expect(conversation().getByText("Done")).toBeTruthy();
    expect(conversation().queryByRole("region")).toBeNull();
    expect(sent()).toHaveLength(2);
  });

  it("shows a cancelled change as Cancelled", async () => {
    openApp({ answers: [CONFIRM_REPLY, CANCELLED_REPLY] });
    await openSidebar();
    await ask("Move Northwind to Negotiation.");
    const card = await conversation().findByRole("region", { name: "Move deal stage" });
    await user().click(within(card).getByRole("button", { name: "Cancel" }));
    expect(await conversation().findByText("Cancelled")).toBeTruthy();
    expect(conversation().getByText("All right, I've left it in Proposal.")).toBeTruthy();
  });

  it("New conversation clears it back to the examples", async () => {
    openApp({ answers: [CONFIRM_REPLY] });
    await openSidebar();
    await ask("Move Northwind to Negotiation.");
    await conversation().findByRole("region", { name: "Move deal stage" });
    await user().click(screen.getByRole("button", { name: "New conversation" }));
    expect(conversation().getByText(EMPTY)).toBeTruthy();
    expect((await box()).getAttribute("placeholder")).toBe("Ask a question");
  });

  it.each(FAILURES)("says $detail with $button, keeping the question", async ({ status, detail, button: next }) => {
    const sent = openApp({ answers: [{ status, body: { detail } }, READ_REPLY] });
    await openSidebar();
    await ask("When does Northwind close?");
    const alert = await conversation().findByRole("alert");
    expect(within(alert).getByText(detail)).toBeTruthy();
    expect(conversation().getByText("When does Northwind close?")).toBeTruthy();

    await user().click(within(alert).getByRole("button", { name: next }));

    if (next === "Try again") {
      expect(await conversation().findByText("Northwind renewal closes on Nov 20.")).toBeTruthy();
      expect(sent()).toHaveLength(2);
    } else {
      expect(conversation().getByText(EMPTY)).toBeTruthy();
      expect(sent()).toHaveLength(1);
    }
  });

  it("says when this copy has no key, with nothing to type in", async () => {
    openApp({ status: NOT_SET_UP_REPLY });
    await user().click(screen.getByRole("button", { name: "Open Copilot" }));
    expect(await within(sidebar()).findByText("The Copilot isn't set up on this copy of Accountable.")).toBeTruthy();
    expect(within(sidebar()).queryByRole("textbox")).toBeNull();
    expect(within(sidebar()).queryByRole("button", { name: "New conversation" })).toBeNull();
    expect(document.activeElement).toBe(sidebar());
  });
});
