import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const signInHeading = (page: Page) => page.getByRole("heading", { name: "Sign in to continue" });

test("the initials open a menu with the name and email", async ({ page }) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "Menu for Pat Tester" });
  await expect(button).toHaveText("PT");
  await button.click();
  const menu = page.getByRole("menu");
  await expect(menu).toContainText("Pat Tester");
  await expect(menu).toContainText("pat@example.test");
  await expect(menu.getByRole("menuitemradio")).toHaveCount(0);
  await expect(menu).not.toContainText("Theme");
  await expect(menu.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
});

test("someone with no name shows as their email", async ({ pageAs }) => {
  const lee = await pageAs("lee");
  await lee.goto("/");
  const button = lee.getByRole("button", { name: "Menu for lee@example.test" });
  await expect(button).toHaveText("L");
  await button.click();
  await expect(lee.getByRole("menu")).toContainText("lee@example.test");
});

test("signing out shows the sign-in screen, at every address, and after a reload", async ({ page }) => {
  await page.goto("/contacts");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  await page.getByRole("button", { name: /^Menu for / }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(signInHeading(page)).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(0);
  await page.goto("/deals");
  await expect(signInHeading(page)).toBeVisible();
  await page.reload();
  await expect(signInHeading(page)).toBeVisible();
});

test("signing out in one tab signs out the other", async ({ page }) => {
  await page.goto("/");
  const other = await page.context().newPage();
  await other.goto("/deals");
  await expect(other.locator("tbody tr").first()).toBeVisible();
  await page.getByRole("button", { name: /^Menu for / }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(signInHeading(other)).toBeVisible();
});

test("signing out works by keyboard", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^Menu for / }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Sign out" }).focus();
  await page.keyboard.press("Enter");
  await expect(signInHeading(page)).toBeVisible();
});
