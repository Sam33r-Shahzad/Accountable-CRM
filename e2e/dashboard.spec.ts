import type { Page } from "@playwright/test";
import { day, expect, test } from "./app";

const headline = (page: Page, label: string) => page.locator("dl > div").filter({ hasText: label }).locator("dd");
const dollars = async (page: Page, label: string) => Number((await headline(page, label).textContent())!.replace(/[$,]/g, ""));

test("winning a deal and adding a follow-up change the dashboard", async ({ page, add }) => {
  const deal = await add("deals", { name: "Big win", stage: "New", value_cents: 1_234_500, close_date: day(9) });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sales funnel" })).toBeVisible();
  const [revenue, open, won] = [
    await dollars(page, "Revenue won this month"),
    await dollars(page, "Open pipeline"),
    await dollars(page, "Deals won this month"),
  ];

  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Stage").click();
  await page.getByRole("option", { name: "Won" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Moved from New to Won")).toBeVisible();
  await page.getByLabel("Description").fill("Send a thank-you card");
  await page.getByLabel("Follow up on").fill(day(-30));
  await page.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByRole("list", { name: "Timeline" })).toContainText("Send a thank-you card");

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect.poll(() => dollars(page, "Revenue won this month")).toBe(revenue + 12_345);
  expect(await dollars(page, "Open pipeline")).toBe(open - 12_345);
  expect(await dollars(page, "Deals won this month")).toBe(won + 1);
  await expect(page.getByRole("list", { name: "Recent activity" })).toContainText("Moved from New to Won");
  const first = page.getByRole("list", { name: "Follow-ups" }).getByRole("listitem").first();
  await expect(first).toContainText("Send a thank-you card");
  await expect(first).toContainText("Overdue");
  await first.getByRole("link", { name: "Big win" }).click();
  await expect(page).toHaveURL(`/deals/${deal.id}`);
});

test("mark a follow-up done, then undo it", async ({ page }) => {
  await page.goto("/");
  const followUps = page.getByRole("list", { name: "Follow-ups" }).getByRole("listitem");
  await expect(followUps).toHaveCount(9);
  const text = await followUps.first().locator("p").textContent();
  await followUps.first().getByRole("checkbox").click();
  await expect(followUps).toHaveCount(8);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(followUps).toHaveCount(9);
  await expect(followUps.first()).toContainText(text!);
  await followUps.first().getByRole("checkbox").click();
  await expect(followUps).toHaveCount(8);
  await page.reload();
  await expect(followUps).toHaveCount(8);
});

test("the dashboard and the pipeline agree", async ({ page, add }) => {
  // Awkward amounts, which would disagree if each was rounded before adding up.
  for (let i = 0; i < 7; i++)
    await add("deals", { name: `Odd ${i}`, stage: "New", value_cents: 33_333 + i, probability: 33, close_date: day(9) });
  await page.goto("/");
  const figures = [await headline(page, "Open pipeline").textContent(), await headline(page, "Expected revenue").textContent()];
  const stages = await page.getByRole("region", { name: "Open pipeline" }).locator("tbody tr").allTextContents();
  await page.goto("/pipeline");
  await expect(headline(page, "Open pipeline")).toHaveText(figures[0]!);
  await expect(headline(page, "Expected revenue")).toHaveText(figures[1]!);
  for (const stage of stages) {
    const [, name, value, expected] = stage.match(/(\w+)(\$[\d,]+)(\$[\d,]+)/)!;
    const column = page.getByRole("region", { name, exact: true });
    await expect(column).toContainText(value);
    await expect(column).toContainText(`${expected} expected`);
  }
});

test("charts show exact figures on hover, and as a table", async ({ page }) => {
  await page.goto("/");
  await page.locator(".recharts-surface").first().hover();
  await expect(page.getByText(/won in \w+ \d{4}/)).toBeVisible();
  await expect(page.getByText(/deals? won$/)).toBeVisible();
  await page.getByRole("button", { name: "Revenue won: show table" }).click();
  await expect(page.locator("main section").first().locator("tbody tr")).toHaveCount(12);
  await page.getByRole("button", { name: "Sales funnel: show table" }).click();
  await expect(page.getByRole("columnheader", { name: "Value that reached it" })).toBeVisible();
});

test.describe("with no records", () => {
  test.use({ data: "empty" });
  test("every screen says what to do next", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("No follow-ups left")).toBeVisible();
    await expect(page.getByText("Nothing yet")).toBeVisible();
    for (const kind of ["deals", "contacts", "organizations"]) {
      await page.goto(`/${kind}`);
      await expect(page.getByText(`No ${kind} yet`)).toBeVisible();
    }
  });
});
