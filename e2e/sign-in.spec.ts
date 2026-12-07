import { expect, person, SESSION_KEY, sessionFor, signInOnScreen, test } from "./app";

test.describe("signed out", () => {
  test.use({ signedInAs: null });

  test("every address shows the sign-in screen, and the API refuses", async ({ page, request }) => {
    for (const path of ["/", "/organizations", "/contacts/1", "/deals/1", "/pipeline", "/nowhere"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: "Sign in to continue" })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Sections" })).toHaveCount(0);
    }
    await expect(page).toHaveTitle("Sign in | Accountable");
    for (const path of ["organizations", "contacts", "deals", "dashboard", "deals/1"]) {
      expect((await request.get(`/api/${path}`)).status()).toBe(401);
    }
    expect((await request.post("/api/organizations", { data: { name: "Sneaky" } })).status()).toBe(401);
  });

  test("signing in lands on the page that was asked for, and a reload stays signed in", async ({ page }) => {
    await page.goto("/pipeline");
    await signInOnScreen(page, "pat");
    await expect(page.getByRole("heading", { name: "Pipeline" })).toBeVisible();
    await expect(page).toHaveURL(/\/pipeline$/);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Pipeline" })).toBeVisible();
  });

  test("a wrong password says so and keeps the email", async ({ page, expectedErrors }) => {
    expectedErrors.push(/status of 400/);
    await page.goto("/");
    await page.getByLabel("Email").fill(person("pat").email);
    await page.getByLabel("Password").fill("not the password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toHaveText("That email and password don't match.");
    await expect(page.getByLabel("Email")).toHaveValue(person("pat").email);
    await expect(page.getByLabel("Password")).toHaveValue("");
  });

  test("when the sign-in service can't be reached, it says so", async ({ page, app, expectedErrors }) => {
    expectedErrors.push(/Failed to load resource/);
    await page.route(`${app.authUrl}/**`, (route) => route.abort());
    await page.goto("/");
    await page.getByLabel("Email").fill(person("pat").email);
    await page.getByLabel("Password").fill(person("pat").password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toHaveText("Can't reach the sign-in service. Check your internet connection and try again.");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  test("a session the server no longer accepts ends, and says why", async ({ page, app, expectedErrors }) => {
    expectedErrors.push(/status of 401/);
    const session = await sessionFor(app.authUrl, "pat");
    session.access_token = session.access_token.slice(0, -4) + "AAAA"; // its signature no longer matches
    await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [SESSION_KEY, JSON.stringify(session)]);
    await page.goto("/deals");
    await expect(page.getByRole("alert")).toHaveText("Your session has ended. Sign in again.");
  });
});
