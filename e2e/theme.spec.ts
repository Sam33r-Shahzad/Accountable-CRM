import type { Locator, Page } from "@playwright/test";
import { day, expect, signInOnScreen, test } from "./app";

const LIGHT = { page: "rgb(240, 244, 245)", panel: "rgb(255, 255, 255)", ink: "rgb(7, 59, 76)" };
const DARK = { page: "rgb(4, 35, 46)", panel: "rgb(0, 0, 0)", ink: "rgb(205, 216, 219)" };

const style = (locator: Locator, property: "backgroundColor" | "color" | "fill") =>
  locator.evaluate((element, name) => getComputedStyle(element)[name], property);
const isDark = (page: Page) => page.evaluate(() => document.documentElement.classList.contains("dark"));
const modeSwitch = (page: Page) => page.getByRole("switch", { name: "Dark mode" });

/** The page, its text, and the dashboard's first panel. */
async function expectColors(page: Page, colors: typeof LIGHT) {
  await expect.poll(() => style(page.locator("body"), "backgroundColor")).toBe(colors.page);
  expect(await style(page.locator("body"), "color")).toBe(colors.ink);
  expect(await style(page.getByRole("region", { name: "Follow-ups" }), "backgroundColor")).toBe(colors.panel);
}

test("dark mode is off at first, even on a dark device, and the switch is on every page", async ({ page, add }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  const deal = await add("deals", { name: "Shelving", stage: "New", value_cents: 100_000, close_date: day(9) });
  for (const path of [`/deals/${deal.id}`, "/organizations", "/contacts", "/deals", "/pipeline", "/"]) {
    await page.goto(path);
    await expect(modeSwitch(page)).toHaveAttribute("aria-checked", "false");
  }
  expect(await isDark(page)).toBe(false);
  await expectColors(page, LIGHT);
});

test("turning dark mode on is remembered after a reload, and so is turning it off", async ({ page }) => {
  await page.goto("/");
  await modeSwitch(page).click();
  await expect(modeSwitch(page)).toHaveAttribute("aria-checked", "true");
  await expectColors(page, DARK);

  await page.reload();
  await expect(modeSwitch(page)).toHaveAttribute("aria-checked", "true");
  await expectColors(page, DARK);

  await page.getByRole("link", { name: "Pipeline" }).click();
  await expect(page.getByRole("heading", { name: "Pipeline" })).toBeVisible();
  expect(await style(page.locator("body"), "backgroundColor")).toBe(DARK.page);
  await page.getByRole("link", { name: "Dashboard" }).click();

  await modeSwitch(page).click();
  await expect(modeSwitch(page)).toHaveAttribute("aria-checked", "false");
  await expectColors(page, LIGHT);
  await page.reload();
  await expect(modeSwitch(page)).toHaveAttribute("aria-checked", "false");
  await expectColors(page, LIGHT);
});

test("System, saved when the menu offered it, opens as the device is set, and the switch takes over", async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("accountable-mode", "system");
      sessionStorage.setItem("seeded", "yes");
    }
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(modeSwitch(page)).toHaveAttribute("aria-checked", "true");
  await expectColors(page, DARK);

  await modeSwitch(page).click();
  await expectColors(page, LIGHT);
  await page.reload();
  await expect(modeSwitch(page)).toHaveAttribute("aria-checked", "false");
  await expectColors(page, LIGHT);
});

test("a page opened in dark mode is dark before the app starts", async ({ page, expectedErrors }) => {
  await page.goto("/");
  await modeSwitch(page).click();
  // With the app's own code blocked, only the script in index.html can make the page dark.
  // Only the error a blocked request gives. Chrome leaves the file out of it, and a 404 or a server error reads differently.
  expectedErrors.push(/^Failed to load resource: net::ERR_FAILED$/);
  await page.route("**/src/main.tsx", (route) => route.abort());
  await page.reload();
  expect(await isDark(page)).toBe(true);
  await expect(modeSwitch(page)).toHaveCount(0);
});

test("dialogs, side panels, menus and charts follow the mode", async ({ page }) => {
  await page.goto("/");
  const funnelValue = page.locator("section").filter({ hasText: "Sales funnel" }).locator(".recharts-label-list text").first();
  await expect.poll(() => style(funnelValue, "fill")).toBe(LIGHT.ink);
  await modeSwitch(page).click();
  await expect.poll(() => style(funnelValue, "fill")).toBe(DARK.ink);

  await page.getByRole("button", { name: /^Menu for / }).click();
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

test("when the browser blocks storage, dark mode still works and says it can't be remembered", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Storage is blocked", "SecurityError");
    };
  });
  await page.goto("/");
  // Without storage, the session isn't kept either, so signing in lasts until the page is reloaded.
  await signInOnScreen(page, "pat");
  await modeSwitch(page).click();
  await expect(modeSwitch(page)).toHaveAttribute("aria-checked", "true");
  await expectColors(page, DARK);
  await expect(page.getByText("Dark mode is on, but it can't be remembered because this browser blocks storage.")).toBeVisible();

  await page.reload();
  await signInOnScreen(page, "pat");
  await expect(modeSwitch(page)).toHaveAttribute("aria-checked", "false");
  await expectColors(page, LIGHT);
});

test("each tab keeps its mode until it's refreshed", async ({ page }) => {
  await page.goto("/");
  const other = await page.context().newPage();
  await other.goto("/");
  await expect(modeSwitch(other)).toBeVisible();
  await modeSwitch(page).click();
  expect(await isDark(other)).toBe(false);
  await other.reload();
  await expect(modeSwitch(other)).toHaveAttribute("aria-checked", "true");
  expect(await isDark(other)).toBe(true);
});

test("the switch works by keyboard", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Pipeline" }).focus();
  await page.keyboard.press("Tab");
  await expect(modeSwitch(page)).toBeFocused();

  await page.keyboard.press("Space");
  await expect(modeSwitch(page)).toHaveAttribute("aria-checked", "true");
  expect(await isDark(page)).toBe(true);
  await page.keyboard.press("Enter");
  await expect(modeSwitch(page)).toHaveAttribute("aria-checked", "false");
  expect(await isDark(page)).toBe(false);
});

test("the switch stays at the bottom of the window while the page scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await page.goto("/");
  const top = async () => (await modeSwitch(page).boundingBox())!.y;
  const before = await top();
  expect(before).toBeGreaterThan(400);
  await page.mouse.wheel(0, 2000);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  // Within a pixel: the browser rounds a sticky element's place differently once scrolled.
  expect(await top()).toBeCloseTo(before, 0);
});
