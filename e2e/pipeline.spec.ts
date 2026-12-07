import type { Locator, Page } from "@playwright/test";
import { day, expect, test } from "./app";

const column = (page: Page, stage: string) => page.getByRole("region", { name: stage, exact: true });
const card = (page: Page, name: string) => page.getByRole("group", { name, exact: true });
const names = (page: Page, stage: string) => column(page, stage).getByRole("link").allTextContents();
const expectColumn = (page: Page, stage: string, expected: string[]) =>
  expect.poll(() => names(page, stage), { message: stage, intervals: [50, 100] }).toEqual(expected);

/** Drags the way a hand does, in steps, and drops near the top or bottom of the target. */
async function drag(page: Page, from: Locator, to: Locator, edge: "top" | "bottom" = "top") {
  const start = (await from.boundingBox())!;
  const end = (await to.boundingBox())!;
  const grip = { x: start.width - 8, y: start.height / 2 };
  await page.mouse.move(start.x + grip.x, start.y + grip.y);
  await page.mouse.down();
  const y = edge === "top" ? end.y - start.height / 2 + 10 : end.y + end.height + start.height / 2 - 10;
  await page.mouse.move(end.x + end.width / 2, y + grip.y, { steps: 12 });
  await page.waitForTimeout(50);
  await page.mouse.up();
}

/** A board with just these deals, each worth $1,000, listed from the top of each column down. */
test.use({ data: "empty" });
test.beforeEach(async ({ add, page }) => {
  const deal = { value_cents: 100_000, close_date: day(30) };
  for (const name of ["C", "B", "A"]) await add("deals", { ...deal, name, stage: "New" });
  for (const name of ["Y", "X"]) await add("deals", { ...deal, name, stage: "Proposal" });
  await page.goto("/pipeline");
  await expectColumn(page, "New", ["A", "B", "C"]);
});

test("drag to another column, and the figures change at once", async ({ page }) => {
  // The page's own header, with the totals, not the top bar above it.
  const heading = page.locator("main header").filter({ hasText: "Pipeline" });
  await expect(heading).toContainText("$5,000");
  await expect(heading).toContainText("$1,300"); // 3 at 10%, 2 at 50%

  // Hold the save back, so only the board itself can have changed the figures.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/move", async (route) => (await held, route.continue()));
  await drag(page, card(page, "B"), card(page, "Y"));
  await expectColumn(page, "Proposal", ["X", "B", "Y"]);
  await expect(column(page, "Proposal")).toContainText("3 deals");
  await expect(column(page, "Proposal")).toContainText("$1,500 expected");
  await expect(column(page, "New")).toContainText("$200 expected");
  await expect(heading).toContainText("$1,700");
  release();

  await expect(page).toHaveURL(/pipeline/);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expectColumn(page, "Proposal", ["X", "B", "Y"]);
  await page.goto("/deals");
  await expect(page.getByRole("row", { name: "Edit B" })).toContainText("Proposal");
  await expect(page.getByRole("row", { name: "Edit B" })).toContainText("50%");
});

test("drag up and down a column, into an empty one, and to Won", async ({ page }) => {
  await drag(page, card(page, "A"), card(page, "C"), "bottom");
  await expectColumn(page, "New", ["B", "C", "A"]);
  await drag(page, card(page, "A"), card(page, "B"));
  await expectColumn(page, "New", ["A", "B", "C"]);
  await drag(page, card(page, "C"), card(page, "A"), "bottom");
  await expectColumn(page, "New", ["A", "C", "B"]);
  await drag(page, card(page, "A"), column(page, "Qualified"));
  await expectColumn(page, "Qualified", ["A"]);
  await drag(page, card(page, "C"), column(page, "Won"));
  await expectColumn(page, "Won", ["C"]);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expectColumn(page, "New", ["B"]);
  await expectColumn(page, "Qualified", ["A"]);
  await expectColumn(page, "Won", ["C"]);
  await expect(page.locator("main header").filter({ hasText: "Pipeline" })).toContainText("$4,000");
});

test("move with the keyboard, including into an empty column", async ({ page }) => {
  const press = async (...keys: string[]) => {
    for (const key of keys) {
      await page.keyboard.press(key);
      await page.waitForTimeout(80);
    }
  };
  await card(page, "A").focus();
  await press("Space", "ArrowDown", "Space");
  await expectColumn(page, "New", ["B", "A", "C"]);

  await card(page, "A").focus();
  await press("Space", "ArrowRight", "Space");
  await expectColumn(page, "Qualified", ["A"]);

  await card(page, "A").focus();
  await press("Space", "ArrowRight", "ArrowDown", "ArrowDown", "Space");
  await expectColumn(page, "Proposal", ["X", "Y", "A"]);

  await card(page, "A").focus();
  await press("Space", "ArrowRight", "ArrowRight", "Escape");
  await expectColumn(page, "Proposal", ["X", "Y", "A"]);

  await card(page, "X").focus();
  await press("Space", "ArrowRight", "ArrowRight", "ArrowRight", "Space");
  await expectColumn(page, "Lost", ["X"]);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expectColumn(page, "Lost", ["X"]);
  await expectColumn(page, "Proposal", ["Y", "A"]);
});

test("quick moves are saved in order, and cards don't jump in between", async ({ page }) => {
  let saving = 0;
  let most = 0;
  await page.route("**/move", async (route) => {
    most = Math.max(most, ++saving);
    await new Promise((resolve) => setTimeout(resolve, 400));
    saving -= 1;
    await route.continue();
  });
  await drag(page, card(page, "A"), card(page, "Y"));
  await drag(page, card(page, "B"), column(page, "Qualified"));
  await drag(page, card(page, "A"), column(page, "Lost"));
  for (let check = 0; check < 20; check++) {
    expect(await names(page, "Lost")).toEqual(["A"]);
    expect(await names(page, "Qualified")).toEqual(["B"]);
    await page.waitForTimeout(100);
  }
  expect(most).toBe(1);
  await page.reload();
  await expectColumn(page, "Lost", ["A"]);
  await expectColumn(page, "Proposal", ["X", "Y"]);
});

test("a card can be picked up again the moment it's dropped", async ({ page }) => {
  const a = (await card(page, "A").boundingBox())!;
  const c = (await card(page, "C").boundingBox())!;
  const x = a.x + a.width - 8;
  const [top, bottom] = [a.y + a.height / 2, c.y + c.height / 2];
  for (const [from, to] of [
    [top, bottom + 20],
    [bottom, top - 20],
  ]) {
    await page.mouse.move(x, from);
    await page.mouse.down();
    await page.mouse.move(x, to, { steps: 12 });
    await page.waitForTimeout(50);
    await page.mouse.up();
  }
  await expectColumn(page, "New", ["A", "B", "C"]);
});

test("a card goes back if saving fails", async ({ page, expectedErrors }) => {
  expectedErrors.push(/500/);
  await page.route("**/move", (route) => route.fulfill({ status: 500 }));
  await drag(page, card(page, "A"), column(page, "Won"));
  await expect(page.getByText("A couldn't be moved")).toBeVisible();
  await expectColumn(page, "New", ["A", "B", "C"]);
  await expectColumn(page, "Won", []);
});

test("add a deal in a column, and late deals stand out", async ({ page, add }) => {
  await page.getByRole("button", { name: "Add deal to Negotiation" }).click();
  await page.getByLabel("Name").fill("Straight in");
  await page.getByLabel("Value").fill("2000");
  await page.getByLabel("Expected close date").fill(day(5));
  await page.getByRole("button", { name: "Save" }).click();
  await expectColumn(page, "Negotiation", ["Straight in"]);
  await expect(column(page, "Negotiation")).toContainText("$1,500 expected");

  await add("deals", { name: "Slow", stage: "New", value_cents: 1, close_date: day(-1) });
  await page.reload();
  await expect(card(page, "Slow")).toContainText("Late");
  await expect(card(page, "A")).not.toContainText("Late");
  await card(page, "Slow").getByRole("link").click();
  await expect(page).toHaveURL(/deals\/\d+/);
});
