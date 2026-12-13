import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { user } from "../test-utils";
import { ConfirmCard } from "./ConfirmCard";
import { MOVE_CARD } from "./test-copilot";

function show(deciding = false, pending = MOVE_CARD) {
  const onDecide = vi.fn();
  render(<ConfirmCard pending={pending} deciding={deciding} onDecide={onDecide} />);
  return onDecide;
}

describe("a change's card", () => {
  it("says what will change, and each field now, struck through, and after", () => {
    show();
    const card = screen.getByRole("region", { name: "Move deal stage" });
    expect(card.querySelector("p")?.textContent).toBe("Move Northwind renewal from Proposal to Negotiation");
    expect(screen.getByText("Stage").tagName).toBe("DT");
    expect(screen.getByText("Proposal").tagName).toBe("DEL");
    expect(screen.getByText("Negotiation").tagName).toBe("SPAN");
  });

  it("shows only the value after for a field a new record will have", () => {
    show(false, {
      ...MOVE_CARD,
      summary: "Add contact Ana Lima",
      fields: [{ name: "Name", now: null, after: "Ana Lima" }],
    });
    expect(document.querySelector("del")).toBeNull();
    expect(screen.getByText("Ana Lima")).toBeTruthy();
  });

  it("says Confirm or Cancel", async () => {
    const onDecide = show();
    await user().click(screen.getByRole("button", { name: "Confirm" }));
    await user().click(screen.getByRole("button", { name: "Cancel" }));
    expect(onDecide.mock.calls).toEqual([[true], [false]]);
  });

  it("turns both off while the decision is on its way", () => {
    show(true);
    expect(screen.getByRole("button", { name: "Confirm" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Cancel" }).hasAttribute("disabled")).toBe(true);
  });
});
