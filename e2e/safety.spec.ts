import { execFileSync } from "node:child_process";
import { expect, test, withoutSupabase } from "./app";

test("the reset command brings back the sample data while the app is running", async ({ page, request, app }) => {
  await request.delete("/api/organizations/1");
  execFileSync(process.execPath, ["scripts/seed.mjs", "--yes"], {
    env: withoutSupabase({ ACCOUNTABLE_DATABASE: app.database }),
  });
  await page.goto("/organizations");
  await expect(page.locator("tbody tr")).toHaveCount(25);
});

test("another website can't change the data", async ({ request }) => {
  const headers = { origin: "https://evil.example" };
  expect((await request.post("/api/organizations", { data: { name: "Sneaky" }, headers })).status()).toBe(403);
  expect((await request.delete("/api/organizations/1", { headers })).status()).toBe(403);
  expect((await request.get("/api/organizations/1")).status()).toBe(200);
});

test("if the backend stops answering, the screen says so and can try again", async ({ page, expectedErrors }) => {
  expectedErrors.push(/Failed to load resource/);
  await page.route("**/api/deals", (route) => route.abort());
  await page.goto("/deals");
  await expect(page.getByRole("alert")).toContainText("isn't responding");
  await page.unroute("**/api/deals");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator("tbody tr").first()).toBeVisible();
});

test("works when the browser says it's offline but can still reach the app", async ({ page }) => {
  // The browser reports no connection, though it can still reach the app, as with a flaky network.
  await page.addInitScript(() => Object.defineProperty(navigator, "onLine", { get: () => false }));
  await page.goto("/contacts");
  await expect(page.locator("tbody tr").first()).toBeVisible();
});
