import { day, expect, test } from "./app";

test("add, find, edit and delete a deal", async ({ page, add }) => {
  await add("organizations", { name: "Zephyr Glass" });
  const { id } = await add("organizations", { name: "Quill Press" });
  await add("contacts", { name: "Ottoline Quill", organization_id: id });

  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await page.getByLabel("Name").fill("Print room benches");
  await page.getByLabel("Value").fill("$12,500.50");
  await page.getByLabel("Expected close date").fill(day(30));
  await page.getByLabel("Main contact").click();
  await page.getByPlaceholder("Search by name").fill("ottol");
  await page.getByRole("option", { name: "Ottoline Quill" }).click();
  await expect(page.getByLabel("Organization"), "the contact's organization is filled in").toHaveText("Quill Press");
  await page.getByRole("button", { name: "Save" }).click();

  await page.getByRole("searchbox").fill("quill print");
  const row = page.getByRole("row", { name: "Print room benches" });
  await expect(row).toContainText("$12,500.50");
  await expect(row).toContainText("10%");
  await page.reload();
  await expect(page.getByRole("row")).toHaveCount(2); // the headings, and this deal

  await page.getByRole("button", { name: "Edit Print room benches" }).click();
  await page.getByLabel("Stage").click();
  await page.getByRole("option", { name: "Won" }).click();
  await expect(page.getByLabel("Probability")).toHaveValue("100");
  await expect(page.getByLabel("Close date")).toHaveValue(day(0));
  await page.getByLabel("Stage").click();
  await page.getByRole("option", { name: "Proposal" }).click();
  await expect(page.getByLabel("Probability")).toHaveValue("50");
  await expect(page.getByLabel("Expected close date")).toHaveValue(day(30));
  await page.getByLabel("Probability").fill("65");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(row).toContainText("Proposal");
  await expect(row).toContainText("65%");

  await page.getByRole("button", { name: "Delete Print room benches" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("0 activities and 1 stage change");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(row).toBeVisible();
  await page.getByRole("button", { name: "Delete Print room benches" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Nothing matches")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Nothing matches")).toBeVisible();
});

test("sort by every column, with stages in pipeline order", async ({ page, add }) => {
  const deals = [
    { name: "Sortable B", stage: "Won", value_cents: 900, close_date: day(-1) },
    { name: "Sortable a", stage: "New", value_cents: 10_000, close_date: day(3), probability: 90 },
    { name: "Sortable C", stage: "Negotiation", value_cents: 100, close_date: day(2) },
  ];
  for (const deal of deals) await add("deals", deal);
  await page.goto("/deals?search=sortable");

  const order = () => page.locator("tbody tr td:first-child").allTextContents();
  const sorted = async (heading: string, expected: string) => {
    await page.getByRole("button", { name: heading, exact: true }).click();
    await expect.poll(async () => (await order()).map((name) => name.at(-1)).join("")).toBe(expected);
  };
  await expect.poll(async () => (await order()).map((name) => name.at(-1)).join("")).toBe("aCB"); // pipeline order
  await sorted("Name", "aBC");
  await sorted("Name", "CBa");
  await sorted("Stage", "aCB");
  await sorted("Value", "CBa");
  await sorted("Close date", "BCa");
  await sorted("Probability", "CaB");
  await page.reload();
  await expect.poll(async () => (await order()).length).toBe(3);
  await sorted("Probability", "BaC");
});

test("a mistake keeps what was typed and says what's wrong", async ({ page, expectedErrors }) => {
  expectedErrors.push(/422/);
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await page.getByLabel("Name").fill("   ");
  await page.getByLabel("Value").fill("lots");
  await page.getByLabel("Expected close date").fill(day(1));
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert")).toContainText("Value must be an amount");
  await page.getByLabel("Value").fill("5");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert")).toContainText("Name is required.");
  await expect(page.getByLabel("Expected close date")).toHaveValue(day(1));
});

test("pages of 50, and late deals stand out", async ({ page, add }) => {
  await add("deals", { name: "Overdue desks", stage: "New", value_cents: 1, close_date: day(-1) });
  await page.goto("/deals");
  await expect(page.getByRole("row")).toHaveCount(51);
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await page.getByRole("searchbox").fill("overdue desks");
  await expect(page.getByRole("row", { name: "Overdue desks" })).toContainText("Late");
});
