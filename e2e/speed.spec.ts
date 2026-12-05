import { expect, test } from "./app";

test.use({ data: "large" });

test("every screen shows its data within a second, with 1,000 contacts, 300 organizations and 500 deals", async ({ page }) => {
  const screens: [path: string, shown: string][] = [
    ["/", ".recharts-surface"],
    ["/organizations", "tbody tr"],
    ["/contacts", "tbody tr"],
    ["/deals", "tbody tr"],
    ["/pipeline", "li"],
    ["/organizations/5", "dl"],
    ["/contacts/5", "dl"],
    ["/deals/5", "dl"],
  ];
  await page.goto("/"); // the very first page also gets the app itself ready
  await page.locator("main .recharts-surface").first().waitFor();
  for (const [path, shown] of screens) {
    const start = Date.now();
    await page.goto(path, { waitUntil: "commit" });
    await page.locator(`main ${shown}`).first().waitFor();
    const taken = Date.now() - start;
    console.log(`${path} took ${taken} ms`);
    expect(taken, path).toBeLessThan(1000);
  }

  // Choosing from 1,000 contacts shows only the closest matches.
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await page.getByLabel("Main contact").click();
  await page.getByPlaceholder("Search by name").fill("contacts 99");
  await expect(page.getByRole("option")).toHaveCount(11);
  await page.getByPlaceholder("Search by name").fill("contacts");
  await expect(page.getByRole("option")).toHaveCount(20);
});
