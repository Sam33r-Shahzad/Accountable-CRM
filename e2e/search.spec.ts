import { expect, test } from "./app";

const box = (page: import("@playwright/test").Page) => page.getByRole("combobox", { name: "Search" });
const results = (page: import("@playwright/test").Page) => page.getByRole("listbox", { name: "Search results" });

test("finds an organization, a contact and a deal by part of a name, in another case", async ({ page }) => {
  await page.goto("/pipeline");
  await box(page).fill("HARBOR");
  await expect(results(page).getByRole("group", { name: "Organizations" })).toContainText("Harborview Clinic");
  await results(page).getByRole("option", { name: "Harborview Clinic" }).click();
  await expect(page.getByRole("heading", { name: "Harborview Clinic" })).toBeVisible();
  await expect(box(page)).toHaveValue("");

  await box(page).fill("priya");
  await results(page)
    .getByRole("option", { name: /Priya Nair/ })
    .click();
  await expect(page.getByRole("heading", { name: "Priya Nair" })).toBeVisible();

  await box(page).fill("reception");
  const deals = results(page).getByRole("group", { name: "Deals" });
  await expect(deals.getByRole("option", { name: /Clinic reception desks/ })).toContainText("Harborview Clinic");
  await deals.getByRole("option", { name: /Clinic reception desks/ }).click();
  await expect(page.getByRole("heading", { name: "Clinic reception desks" })).toBeVisible();
});

test("works by keyboard, and / jumps to the box", async ({ page }) => {
  await page.goto("/");
  await expect(box(page)).toBeVisible();
  await page.keyboard.press("/");
  await expect(box(page)).toBeFocused();
  await page.keyboard.type("northwind");
  await expect(results(page).getByRole("option").first()).toContainText("Northwind Logistics");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/(organizations|contacts|deals)\/\d+$/);

  await box(page).fill("acme");
  await page.keyboard.press("Escape");
  await expect(results(page)).toHaveCount(0);
});

test("says when nothing matches", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("zzzz");
  await expect(results(page)).toContainText("Nothing matches “zzzz”");
});

test("/ typed into a form is just a slash", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Website").press("/");
  await expect(page.getByLabel("Website")).toHaveValue("/");
});

test("the top bar stays at the top while the page scrolls", async ({ page }) => {
  await page.goto("/deals");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  await page.mouse.wheel(0, 2000);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
  const { y } = (await box(page).boundingBox())!;
  expect(y).toBeLessThan(40);
});
