import type { APIRequestContext, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import {
  addBill,
  addContact,
  addDeal,
  addOrganization,
  column,
  emptyDatabase,
  modelRequests,
  scriptModel,
  SIGNED_IN,
} from "./helpers";

test.beforeEach(emptyDatabase);

const BUSY = "The Copilot's model is busy right now. Try again in a minute.";
const FOCUS = { light: "rgb(17, 138, 178)", dark: "rgb(76, 179, 214)" };
const RAISED = { light: "rgb(255, 255, 255)", dark: "rgb(18, 64, 79)" };

const sidebar = (page: Page) => page.getByRole("complementary", { name: "Copilot" });
const conversation = (page: Page) => sidebar(page).getByRole("log", { name: "Conversation" });
const box = (page: Page) => sidebar(page).getByRole("textbox", { name: "Ask the Copilot" });
const openButton = (page: Page) => page.getByRole("button", { name: "Open Copilot" });

async function northwind(request: APIRequestContext, stage = "proposal") {
  const organization = await addOrganization(request, "Northwind");
  const contact = await addContact(request, "Ana Lima", organization.id);
  return addDeal(request, "Northwind renewal", {
    organization_id: organization.id,
    main_contact_id: contact.id,
    stage,
  });
}

/** Asks a question and waits for the chat request it causes to be answered. */
async function ask(page: Page, question: string) {
  await box(page).fill(question);
  const answered = page.waitForResponse(
    (response) => response.request().method() === "POST" && new URL(response.url()).pathname === "/api/copilot/chat",
  );
  await box(page).press("Enter");
  return answered;
}

async function decide(page: Page, choice: "Confirm" | "Cancel") {
  const answered = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/copilot/chat");
  await sidebar(page).getByRole("region", { name: "Move deal stage" }).getByRole("button", { name: choice }).click();
  return answered;
}

test("a question shows the read it made, marked Done, before the answer, and the conversation stays across pages", async ({
  page,
  request,
}) => {
  await northwind(request);
  await scriptModel({ calls: [["list_deals", { text: "Northwind" }]] }, "Northwind renewal is in Proposal.");
  await page.goto("/");
  await openButton(page).click();
  await expect(box(page)).toBeFocused();

  expect((await ask(page, "Where is the Northwind deal?")).ok()).toBe(true);

  const row = conversation(page).getByRole("listitem").filter({ hasText: "Read deals" });
  await expect(row.getByText("Done")).toBeVisible();
  const answer = conversation(page).getByText("Northwind renewal is in Proposal.");
  await expect(answer).toBeVisible();
  expect((await row.boundingBox())!.y).toBeLessThan((await answer.boundingBox())!.y);
  await row.getByRole("button", { name: "Show what Read deals was asked" }).click();
  await expect(row.locator("pre").first()).toContainText('"text": "Northwind"');
  await expect(row.locator("pre").last()).toContainText('"total_matched": 1');
  const [, second] = await modelRequests();
  expect(second.messages.at(-1)?.content).toContain("Northwind renewal");

  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Contacts" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
  await expect(answer).toBeVisible();
  await expect(page).toHaveURL(/\/contacts$/);
});

test("a stage move waits for Confirm: Cancel leaves the deal, Confirm moves it on the Pipeline beside", async ({
  page,
  request,
}) => {
  const deal = await northwind(request);
  const move = { calls: [["move_deal_stage", { deal_id: deal.id, stage: "negotiation" }]] } as const;
  await scriptModel(
    { calls: [...move.calls] },
    "All right, I've left it in Proposal.",
    { calls: [...move.calls] },
    "Moved Northwind renewal to Negotiation.",
  );
  await page.goto("/pipeline");
  await expect(column(page, "proposal").getByText("Northwind renewal")).toBeVisible();
  await openButton(page).click();

  await ask(page, "Move Northwind to Negotiation.");
  const card = sidebar(page).getByRole("region", { name: "Move deal stage" });
  await expect(card.getByText("Move Northwind renewal from Proposal to Negotiation")).toBeVisible();
  await expect(box(page)).toHaveAttribute("placeholder", "Confirm or cancel the change first.");
  await expect(sidebar(page).getByRole("button", { name: "Send" })).toBeDisabled();

  await decide(page, "Cancel");
  await expect(conversation(page).getByText("Cancelled")).toBeVisible();
  await expect(conversation(page).getByText("All right, I've left it in Proposal.")).toBeVisible();
  expect((await (await request.get(`/api/deals/${deal.id}`)).json()).stage).toBe("proposal");

  await ask(page, "Actually, do move it.");
  await expect(card.getByText("Move Northwind renewal from Proposal to Negotiation")).toBeVisible();
  expect((await decide(page, "Confirm")).ok()).toBe(true);

  await expect(conversation(page).getByText("Moved Northwind renewal to Negotiation.")).toBeVisible();
  await expect(column(page, "negotiation").getByText("Northwind renewal")).toBeVisible();
  const moved = await (await request.get(`/api/deals/${deal.id}`)).json();
  expect(moved.stage).toBe("negotiation");
  expect(moved.updated_by.name).toBe(SIGNED_IN.name);
});

test("marking a bill paid is blocked with its words, and the bill stays unpaid", async ({ page, request }) => {
  const supplier = await addOrganization(request, "Cloud Host");
  const bill = await addBill(request, { organization_id: supplier.id });
  await scriptModel({ calls: [["mark_bill_paid", { bill_id: bill.id }]] }, "I'm not allowed to mark bills paid.");
  await page.goto("/bills");
  await openButton(page).click();

  await ask(page, "Mark the Cloud Host bill paid.");

  const row = conversation(page).getByRole("listitem").filter({ hasText: "Mark bill paid" });
  await expect(row.getByText("Blocked")).toBeVisible();
  await expect(row.getByText(/^The Copilot isn't allowed to/)).toBeVisible();
  await expect(conversation(page).getByText("I'm not allowed to mark bills paid.")).toBeVisible();
  expect((await (await request.get(`/api/bills/${bill.id}`)).json()).paid_on).toBeNull();
});

test("a model that stays busy says so, the page beside keeps working, and Try again asks again", async ({
  page,
  expectConsoleError,
}) => {
  expectConsoleError(/status of 503.*\/api\/copilot\/chat/);
  await scriptModel({ status: 429 }, { status: 429 }, { status: 429 }, { status: 429 }, "Back now.");
  await page.goto("/organizations");
  await openButton(page).click();

  const reply = await ask(page, "Who owes us money?");

  expect(reply.status()).toBe(503);
  const alert = conversation(page).getByRole("alert");
  await expect(alert.getByText(BUSY)).toBeVisible();
  await expect(conversation(page).getByText("Who owes us money?")).toBeVisible();
  expect(await modelRequests()).toHaveLength(4);
  await page.getByRole("button", { name: "Add organization" }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const answered = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/copilot/chat");
  await alert.getByRole("button", { name: "Try again" }).click();
  expect((await answered).ok()).toBe(true);
  await expect(conversation(page).getByText("Back now.")).toBeVisible();
});

for (const mode of ["light", "dark"] as const) {
  test(`works by keyboard with the focus ring, on the raised surface, in ${mode} mode`, async ({ page }) => {
    await page.addInitScript((chosen) => localStorage.setItem("accountable-mode", chosen), mode);
    await scriptModel("Two deals close this month.");
    await page.goto("/organizations");
    await expect(page.getByRole("heading", { level: 1, name: "Organizations" })).toBeVisible();
    await page.getByRole("button", { name: /^Menu for / }).focus();

    await page.keyboard.press("Tab");
    await expect(openButton(page)).toBeFocused();
    await expect(openButton(page)).toHaveCSS("outline-color", FOCUS[mode]);
    await expect(openButton(page)).toHaveCSS("background-color", "rgb(6, 214, 160)");
    await page.keyboard.press("Enter");

    await expect(box(page)).toBeFocused();
    await expect(sidebar(page)).toHaveCSS("background-color", RAISED[mode]);
    await expect(sidebar(page)).toHaveCSS("width", "400px");
    await page.keyboard.type("Which deals close this month?");
    const answered = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/copilot/chat");
    await page.keyboard.press("Enter");
    expect((await answered).ok()).toBe(true);
    await expect(conversation(page).getByText("Two deals close this month.")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Open Copilot" })).toBeFocused();
    await expect(sidebar(page)).toBeHidden();
    await expect(page).toHaveURL(/\/organizations$/);
  });
}
