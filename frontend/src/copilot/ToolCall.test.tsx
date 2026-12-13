import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { user } from "../test-utils";
import type { ToolCall as Call, ToolChip } from "./queries";
import { BLOCKED_WORDS, MARK_PAID, READ_DEAL, call } from "./test-copilot";
import { ToolCall } from "./ToolCall";

function show(chip: ToolChip | "waiting", reply?: string, called: Call = READ_DEAL) {
  render(
    <MemoryRouter>
      <ToolCall call={called} chip={chip} reply={reply} />
    </MemoryRouter>,
  );
}

describe("a tool row", () => {
  it.each([
    ["done", "Done", "bg-sea-green"],
    ["waiting", "Waiting for you", "bg-marigold"],
    ["cancelled", "Cancelled", "text-muted"],
    ["blocked", "Blocked", "bg-chip-alert"],
    ["failed", "Failed", "bg-coral"],
  ] as const)("shows %s as %s, in its token", (chip, word, token) => {
    show(chip, chip === "waiting" ? undefined : "{}");
    expect(screen.getByText(word).className).toContain(token);
  });

  it("names the tool plainly and links to the one record it names", () => {
    show("done", "{}");
    expect(screen.getByRole("link", { name: "Read a deal" }).getAttribute("href")).toBe("/deals/12");
  });

  it("has no link when the tool names no one record", () => {
    show("done", "[]", call("list_deals", "Read deals", { text: "renewal" }));
    expect(screen.getByText("Read deals").tagName).toBe("SPAN");
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("opens and closes by mouse, showing what it was asked and what came back in JetBrains Mono", async () => {
    show("done", JSON.stringify({ id: 12, name: "Northwind renewal" }));
    const chevron = screen.getByRole("button", { name: "Show what Read a deal was asked" });
    expect(chevron.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("Asked")).toBeNull();

    await user().click(chevron);

    expect(chevron.getAttribute("aria-expanded")).toBe("true");
    const [asked, cameBack] = document.querySelectorAll("pre");
    expect(asked.textContent).toBe('{\n  "deal_id": 12\n}');
    expect(cameBack.textContent).toBe('{\n  "id": 12,\n  "name": "Northwind renewal"\n}');
    expect(asked.className).toContain("font-mono");
    expect(cameBack.className).toContain("overflow-x-auto");

    await user().click(chevron);
    expect(screen.queryByText("Asked")).toBeNull();
  });

  it("opens and closes from the keyboard", async () => {
    show("done", "{}");
    const chevron = screen.getByRole("button", { name: "Show what Read a deal was asked" });
    chevron.focus();
    await user().keyboard("{Enter}");
    expect(screen.getByText("Asked")).toBeTruthy();
    await user().keyboard(" ");
    expect(screen.queryByText("Asked")).toBeNull();
  });

  it("cuts what it shows at 2,000 characters", async () => {
    show("done", "x".repeat(2500));
    await user().click(screen.getByRole("button", { name: /^Show what/ }));
    const cameBack = document.querySelectorAll("pre")[1].textContent ?? "";
    expect(cameBack).toBe(`${"x".repeat(2000)}\n(cut: longer than 2,000 characters)`);
  });

  it("shows a refused tool's words under its row, in ink", () => {
    show("blocked", BLOCKED_WORDS, MARK_PAID);
    const words = screen.getByText(BLOCKED_WORDS);
    expect(words.className).toContain("text-ink");
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("shows nothing that came back while it waits", async () => {
    show("waiting");
    await user().click(screen.getByRole("button", { name: /^Show what/ }));
    expect(screen.getByText("Asked")).toBeTruthy();
    expect(screen.queryByText("Came back")).toBeNull();
    expect(within(document.body).getAllByRole("button")).toHaveLength(1);
  });
});
