import type { Locator, Page } from "@playwright/test";
import { day, expect, signInOnScreen, test } from "./app";

const LIGHT = { page: "rgb(240, 244, 245)", panel: "rgb(255, 255, 255)", ink: "rgb(7, 59, 76)" };
const DARK = { page: "rgb(4, 35, 46)", panel: "rgb(0, 0, 0)", ink: "rgb(205, 216, 219)" };

const style = (locator: Locator, property: "backgroundColor" | "color" | "fill") =>
  locator.evaluate((element, name) => getComputedStyle(element)[name], property);
const isDark = (page: Page) => page.evaluate(() => document.documentElement.classList.contains("dark"));
const menuButton = (page: Page) => page.getByRole("button", { name: /^Menu for / });

/** Opens the user menu and picks a theme. */
async function choose(page: Page, theme: "Light" | "Dark" | "System") {
  await menuButton(page).click();
  await page.getByRole("menuitemradio", { name: theme }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
}

/** The theme the menu says is chosen. */
async function chosen(page: Page) {
  await menuButton(page).click();
  const theme = await page.getByRole("menuitemradio", { checked: true }).textContent();
  await page.keyboard.press("Escape");
  return theme;
}

/** The page, its text, and the dashboard's first panel. */
async function expectColors(page: Page, colors: typeof LIGHT) {
  await expect.poll(() => style(page.locator("body"), "backgroundColor")).toBe(colors.page);
  expect(await style(page.locator("body"), "color")).toBe(colors.ink);
  expect(await style(page.getByRole("region", { name: "Follow-ups" }), "backgroundColor")).toBe(colors.panel);
}

test("light at first, even on a dark device, with the menu on every page", async ({ page, add }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  const deal = await add("deals", { name: "Shelving", stage: "New", value_cents: 100_000, close_date: day(9) });
  for (const path of [`/deals/${deal.id}`, "/organizations", "/contacts", "/deals", "/pipeline", "/"]) {
    await page.goto(path);
    await expect(menuButton(page)).toBeVisible();
  }
  expect(await chosen(page)).toBe("Light");
  expect(await isDark(page)).toBe(false);
  await expectColors(page, LIGHT);
  await expect(page.getByRole("switch", { name: "Dark mode" })).toHaveCount(0);
});

test("choosing dark is remembered after a reload, and so is going back to light", async ({ page }) => {
  await page.goto("/");
  await choose(page, "Dark");
  await expectColors(page, DARK);

  await page.reload();
  expect(await chosen(page)).toBe("Dark");
  await expectColors(page, DARK);

  await page.getByRole("link", { name: "Pipeline" }).click();
  await expect(page.getByRole("heading", { name: "Pipeline" })).toBeVisible();
  expect(await style(page.locator("body"), "backgroundColor")).toBe(DARK.page);
  await page.getByRole("link", { name: "Dashboard" }).click();

  await choose(page, "Light");
  await expectColors(page, LIGHT);
  await page.reload();
  expect(await chosen(page)).toBe("Light");
  await expectColors(page, LIGHT);
});

test("System follows the device, and its change, without a reload, and is remembered", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await choose(page, "System");
  await expectColors(page, LIGHT);

  await page.emulateMedia({ colorScheme: "dark" });
  await expectColors(page, DARK);
  await page.emulateMedia({ colorScheme: "light" });
  await expectColors(page, LIGHT);

  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  expect(await chosen(page)).toBe("System");
  await expectColors(page, DARK);
});

test("a page opened in dark, or in System on a dark device, is dark before the app starts", async ({ page, expectedErrors }) => {
  await page.goto("/");
  await choose(page, "Dark");
  // With the app's own code blocked, only the script in index.html can make the page dark.
  // Only the error a blocked request gives. Chrome leaves the file out of it, and a 404 or a server error reads differently.
  expectedErrors.push(/^Failed to load resource: net::ERR_FAILED$/);
  await page.route("**/src/main.tsx", (route) => route.abort());
  await page.reload();
  expect(await isDark(page)).toBe(true);
  await expect(menuButton(page)).toHaveCount(0);

  await page.unroute("**/src/main.tsx");
  await page.reload();
  await choose(page, "System");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.route("**/src/main.tsx", (route) => route.abort());
  await page.reload();
  expect(await isDark(page)).toBe(true);
});

test("dialogs, side panels, menus and charts follow the theme", async ({ page }) => {
  await page.goto("/");
  const funnelValue = page.locator("section").filter({ hasText: "Sales funnel" }).locator(".recharts-label-list text").first();
  await expect.poll(() => style(funnelValue, "fill")).toBe(LIGHT.ink);
  await choose(page, "Dark");
  await expect.poll(() => style(funnelValue, "fill")).toBe(DARK.ink);

  await menuButton(page).click();
  expect(await style(page.getByRole("menu"), "backgroundColor")).toBe("rgb(11, 51, 65)");
  await page.keyboard.press("Escape");

  await page.goto("/deals");
  await page
    .getByRole("button", { name: /^Delete / })
    .first()
    .click();
  const dialog = page.getByRole("alertdialog");
  expect(await style(dialog, "backgroundColor")).toBe(DARK.panel);
  expect(await style(dialog, "color")).toBe(DARK.ink);
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "Add deal" }).click();
  const panel = page.getByRole("dialog", { name: "Add deal" });
  expect(await style(panel, "backgroundColor")).toBe(DARK.panel);
  expect(await style(panel, "color")).toBe(DARK.ink);
});

test("when the browser blocks storage, the theme still works and says it can't be remembered", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Storage is blocked", "SecurityError");
    };
  });
  await page.goto("/");
  // Without storage, the session isn't kept either, so signing in lasts until the page is reloaded.
  await signInOnScreen(page, "pat");
  await choose(page, "Dark");
  await expectColors(page, DARK);
  await expect(page.getByText("Dark theme is on, but it can't be remembered because this browser blocks storage.")).toBeVisible();

  await page.reload();
  await signInOnScreen(page, "pat");
  expect(await chosen(page)).toBe("Light");
  await expectColors(page, LIGHT);
});

test("each tab keeps its theme until it's refreshed", async ({ page }) => {
  await page.goto("/");
  const other = await page.context().newPage();
  await other.goto("/");
  await expect(menuButton(other)).toBeVisible();
  await choose(page, "Dark");
  expect(await isDark(other)).toBe(false);
  await other.reload();
  await expect(menuButton(other)).toBeVisible();
  expect(await isDark(other)).toBe(true);
});

test("the theme can be chosen by keyboard", async ({ page }) => {
  await page.goto("/");
  await menuButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.getByRole("menuitemradio", { name: "Dark" }).focus();
  await page.keyboard.press("Enter");
  expect(await isDark(page)).toBe(true);
  await expect(menuButton(page)).toBeFocused();
});
