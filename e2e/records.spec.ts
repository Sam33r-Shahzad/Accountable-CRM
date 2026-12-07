import type { Page } from "@playwright/test";
import { day, expect, newDatabase, signInOnScreen, startApp, test } from "./app";

const save = (page: Page) => page.getByRole("button", { name: "Save" }).click();
const confirmDelete = (page: Page) => page.getByRole("button", { name: "Delete", exact: true }).click();
const firstCells = (page: Page) => page.locator("tbody tr td:first-child").allTextContents();

test("add, find, sort, edit and delete an organization", async ({ page, add, request }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name").fill("Zinnia Florists");
  await page.getByLabel("Industry").fill("Botany");
  await page.getByLabel("Website").fill("https://zinnia.example");
  await save(page);
  await page.getByRole("searchbox").fill("botany");
  const row = page.getByRole("row", { name: "Zinnia Florists" });
  await expect(row.getByRole("link", { name: "zinnia.example" })).toHaveAttribute("href", "https://zinnia.example");

  await page.getByRole("button", { name: "Edit Zinnia Florists" }).click();
  await page.getByLabel("Website").fill("javascript:alert(1)");
  await save(page);
  await expect(row).toContainText("javascript:alert(1)");
  await expect(row.getByRole("link")).toHaveCount(1); // only its name
  await page.reload();
  await expect(row).toContainText("javascript:alert(1)");

  const { id } = (await (await request.get("/api/organizations")).json()).find((o: { name: string }) => o.name === "Zinnia Florists");
  await add("contacts", { name: "Zed", organization_id: id });
  await add("deals", { name: "Open", organization_id: id, stage: "New", value_cents: 1, close_date: day(1) });
  await add("deals", { name: "Closed", organization_id: id, stage: "Won", value_cents: 1, close_date: day(0) });
  await page.reload();
  await page.getByRole("button", { name: "Delete Zinnia Florists" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("keeps its 1 contact and 2 deals");
  await confirmDelete(page);
  await expect(page.getByText("Nothing matches")).toBeVisible();

  await page.getByRole("searchbox").fill("");
  await page.getByRole("button", { name: "Contacts", exact: true }).click();
  const counts = (await page.locator("tbody td:nth-child(4)").allTextContents()).map(Number);
  expect(counts).toEqual([...counts].sort((a, b) => a - b));
});

test("add, find, sort, edit and delete a contact", async ({ page, add, request }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  await page.getByLabel("Name").fill("Quentin Marsh");
  await page.getByLabel("Email").fill("quentin@example.com");
  await page.getByLabel("Organization").click();
  await page.getByPlaceholder("Search by name").fill("atlas");
  await page.getByRole("option", { name: "Atlas Fitness" }).click();
  await save(page);
  await page.getByRole("searchbox").fill("quentin atlas");
  const row = page.getByRole("row", { name: "Quentin Marsh" });
  await expect(row).toContainText("Lead");

  await page.getByRole("button", { name: "Edit Quentin Marsh" }).click();
  await page.getByLabel("Status").last().click();
  await page.getByRole("option", { name: "Customer" }).click();
  await save(page);
  await expect(row).toContainText("Customer");
  await page.reload();
  await expect(row).toContainText("Customer");

  const { id } = (await (await request.get("/api/contacts")).json()).find((c: { name: string }) => c.name === "Quentin Marsh");
  await add("activities", { type: "call", description: "Hello", contact_id: id });
  await add("deals", { name: "Weights", contact_id: id, stage: "New", value_cents: 1, close_date: day(1) });
  await page.reload();
  await page.getByRole("button", { name: "Delete Quentin Marsh" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("1 activity logged on them");
  await expect(page.getByRole("alertdialog")).toContainText("keeps their 1 deal");
  await confirmDelete(page);
  await expect(page.getByText("Nothing matches")).toBeVisible();

  await page.getByRole("searchbox").fill("");
  await page.getByRole("button", { name: "Name", exact: true }).click();
  const names = await firstCells(page);
  expect(names).toEqual([...names].sort((a, b) => b.localeCompare(a)));
});

test("the status filter works with search, and both survive opening a record", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByLabel("Status").click();
  await page.getByRole("option", { name: "Customer" }).click();
  await expect(page.locator("tbody tr").first()).toBeVisible();
  for (const row of await page.locator("tbody tr").all()) await expect(row).toContainText("Customer");
  await page.getByRole("searchbox").pressSequentially("manager");
  await page.getByRole("button", { name: "Organization", exact: true }).click();
  const found = await firstCells(page);
  expect(found.length).toBeGreaterThan(1);

  for (const back of [() => page.goBack(), () => page.locator("main").getByRole("link", { name: "Contacts" }).click()]) {
    await page.getByRole("link", { name: found[1] }).click();
    await expect(page.getByRole("heading", { name: found[1] })).toBeVisible();
    await back();
    await expect.poll(() => firstCells(page)).toEqual(found);
    await expect(page.getByRole("searchbox")).toHaveValue("manager");
  }
});

test("records lead to the ones they're linked to", async ({ page, add }) => {
  const organization = await add("organizations", { name: "Linked Ltd" });
  const contact = await add("contacts", { name: "Lin Kedd", organization_id: organization.id });
  const deal = await add("deals", { name: "Chain", contact_id: contact.id, stage: "New", value_cents: 1, close_date: day(1) });
  await page.goto(`/organizations/${organization.id}`);
  await page.getByRole("link", { name: "Lin Kedd" }).click();
  await expect(page).toHaveURL(`/contacts/${contact.id}`);
  await page.getByRole("link", { name: "Chain" }).click();
  await expect(page).toHaveURL(`/deals/${deal.id}`);
  await page.getByRole("link", { name: "Linked Ltd" }).click();
  await expect(page.getByRole("link", { name: "Chain" })).toBeVisible();

  // Deleting from its own page goes back to the list, with nothing trying to load it again.
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await confirmDelete(page);
  await expect(page).toHaveURL("/organizations");
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("heading", { name: "Chain" })).toBeVisible();
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Name").fill("Chained");
  await save(page);
  await expect(page.getByRole("heading", { name: "Chained" })).toBeVisible();
});

test("log, edit and delete an activity, with a follow-up and stage changes", async ({ page, add }) => {
  const contact = await add("contacts", { name: "Tima Lyne" });
  const deal = await add("deals", { name: "Saga", contact_id: contact.id, stage: "New", value_cents: 1, close_date: day(1) });
  const entries = page.getByRole("list", { name: "Timeline" }).getByRole("listitem");
  await page.goto(`/deals/${deal.id}`);
  const log = async (type: string, text: string, followUp?: string) => {
    await page.getByText(type, { exact: true }).click();
    await page.getByLabel("Description").fill(text);
    if (followUp) await page.getByLabel("Follow up on").fill(followUp);
    await page.getByRole("button", { name: "Log activity" }).click();
    await expect(entries.first()).toContainText(text);
  };
  await log("Call", "Rang about the saga");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Stage").click();
  await page.getByRole("option", { name: "Proposal" }).click();
  await save(page);
  await expect(entries.first()).toContainText("Moved from New to Proposal");
  await expect(entries.first().getByRole("button")).toHaveCount(0); // stage changes can't be edited
  await log("Email", "Sent the next chapter", day(-1));
  await expect(entries).toHaveCount(3);

  await expect(entries.first()).toContainText("Overdue");
  await entries.first().getByLabel("Done").check();
  await expect(entries.first()).not.toContainText("Overdue");
  await entries.first().getByLabel("Done").uncheck();
  await expect(entries.first()).toContainText("Overdue");

  await page.getByRole("button", { name: "Edit Rang about the saga" }).click();
  await page.getByRole("form", { name: "Edit activity" }).getByLabel("Description").fill("Rang about the sequel");
  await save(page);
  await expect(entries.last()).toContainText("Rang about the sequel");

  await page.goto(`/contacts/${contact.id}`);
  await expect(entries).toHaveCount(3);
  await expect(entries.first().getByRole("link", { name: "Saga" })).toBeVisible();
  await log("Note", "Likes long stories");
  await expect(entries.first().getByRole("link")).toHaveCount(0);
  await page.getByRole("button", { name: "Delete Likes long stories" }).click();
  await confirmDelete(page);
  await expect(entries).toHaveCount(3);
  await page.reload();
  await expect(entries).toHaveCount(3);
});

test("changes are still there after the app restarts", async ({ page, expectedErrors }) => {
  test.setTimeout(60_000);
  expectedErrors.push(/status of 401/); // the session from before the restart
  const database = newDatabase();
  const port = 5400 + test.info().parallelIndex;
  let app = await startApp(port, database.path);
  await page.goto(`${app.url}/organizations`);
  await signInOnScreen(page, "pat");
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name").fill("Still Here Inc");
  await save(page);
  await expect(page.getByRole("link", { name: "Still Here Inc" })).toBeVisible();
  await page.getByRole("button", { name: "Delete Atlas Fitness" }).click();
  await confirmDelete(page);
  await expect(page.getByRole("link", { name: "Atlas Fitness" })).toHaveCount(0);
  await page.goto("about:blank");
  await app.stop();

  app = await startApp(port, database.path);
  await page.goto(`${app.url}/organizations`);
  // The fake sign-in starts again with a new key, so the old session ends.
  await expect(page.getByRole("alert")).toHaveText("Your session has ended. Sign in again.");
  await signInOnScreen(page, "pat");
  await expect(page.getByRole("link", { name: "Still Here Inc" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Atlas Fitness" })).toHaveCount(0);
  await page.goto("about:blank");
  await app.stop();
  database.remove();
});
