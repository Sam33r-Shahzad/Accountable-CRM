import { day, expect, test } from "./app";

const details = (page: import("@playwright/test").Page) => page.getByRole("region", { name: "Details" });

test("a record shows who added it and who last changed it", async ({ page, add }) => {
  const organization = await add("organizations", { name: "Zinnia Florists" });
  await page.goto(`/organizations/${organization.id}`);
  await expect(details(page)).toContainText("Added byPat Tester");
  await expect(details(page)).toContainText("Last changed byPat Tester");
});

test("the sample data shows that nobody added it", async ({ page }) => {
  await page.goto("/organizations/1");
  await expect(details(page)).toContainText("Added bySample data");
  await page.goto("/deals/1");
  await expect(details(page)).toContainText("Added bySample data");
});

test("someone else's changes show their email when they have no name, and everyone sees them", async ({ page, pageAs }) => {
  const lee = await pageAs("lee");
  await lee.goto("/contacts/1");
  await lee.getByRole("button", { name: "Edit", exact: true }).click();
  await lee.getByLabel("Phone").fill("(212) 555-0199");
  await lee.getByRole("button", { name: "Save" }).click();
  await expect(details(lee)).toContainText("Last changed bylee@example.test");

  await page.goto("/contacts/1");
  await expect(details(page)).toContainText("(212) 555-0199");
  await expect(details(page)).toContainText("Added bySample data");
  await expect(details(page)).toContainText("Last changed bylee@example.test");
});

test("timeline entries and recent activity show who added them", async ({ page, add }) => {
  const deal = await add("deals", { name: "Shelving", stage: "New", value_cents: 100_000, close_date: day(9) });
  await page.goto(`/deals/${deal.id}`);
  await page.getByLabel("Description").fill("Called about shelving");
  await page.getByRole("button", { name: "Log activity" }).click();
  const entries = page.getByRole("list", { name: "Timeline" }).getByRole("listitem");
  await expect(entries.first()).toContainText("Called about shelving");
  await expect(entries.first()).toContainText("By Pat Tester");

  await page.goto("/");
  const recent = page.getByRole("list", { name: "Recent activity" }).getByRole("listitem").first();
  await expect(recent).toContainText("Called about shelving");
  await expect(recent).toContainText("By Pat Tester");
});
