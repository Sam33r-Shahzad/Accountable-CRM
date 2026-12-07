import { test as base, expect, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FAKE_USERS } from "../scripts/fake-auth.mjs";

const PYTHON = join(".venv", ...(process.platform === "win32" ? ["Scripts", "python.exe"] : ["bin", "python"]));
export const SESSION_KEY = "accountable-session"; // SESSION_KEY in frontend/src/lib/auth.ts

/** The environment without Supabase's settings, so nothing a test starts can reach it. */
export function withoutSupabase(extra: Record<string, string> = {}) {
  const env = { ...process.env, ...extra };
  for (const name of ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"]) delete env[name];
  return env;
}

/**
 * Starts the app as a user would, with its fake sign-in, on its own ports and with its own database.
 * The fake makes a new key each time it starts, so a restart signs everyone out.
 */
export async function startApp(port: number, database: string) {
  const authPort = port + 2000;
  const child = spawn(process.execPath, ["scripts/dev.mjs", "--test"], {
    env: withoutSupabase({
      ACCOUNTABLE_PORT: `${port}`,
      ACCOUNTABLE_API_PORT: `${port + 1000}`,
      ACCOUNTABLE_AUTH_PORT: `${authPort}`,
      ACCOUNTABLE_DATABASE: database,
    }),
    stdio: ["ignore", "pipe", "inherit"],
  });
  const exited = new Promise((resolve) => child.on("exit", resolve));
  await new Promise<void>((resolve, reject) => {
    child.stdout.on("data", (text) => String(text).includes("ready") && resolve());
    child.on("exit", () => reject(new Error("The app didn't start")));
  });
  return {
    url: `http://localhost:${port}`,
    authUrl: `http://localhost:${authPort}`,
    async stop() {
      // Windows ends only the one process, so it needs telling to end the backend too.
      if (process.platform === "win32") execFileSync("taskkill", ["/pid", `${child.pid}`, "/T", "/F"]);
      else child.kill();
      await exited;
    },
  };
}

export function newDatabase() {
  const folder = mkdtempSync(join(tmpdir(), "accountable-"));
  return { path: join(folder, "test.db"), remove: () => rmSync(folder, { recursive: true, force: true }) };
}

export type Person = "pat" | "lee";
export const person = (who: Person) => FAKE_USERS.find((user) => user.email.startsWith(who))!;

/** Signs in with the fake, as the screen would, and returns the session the browser keeps. */
export async function sessionFor(authUrl: string, who: Person) {
  const { email, password } = person(who);
  const response = await fetch(`${authUrl}/auth/v1/token?grant_type=password`, {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  expect(response.ok).toBe(true);
  return response.json();
}

/** What a browser signed in as this person has stored. */
export function storedSession(url: string, session: unknown) {
  return { cookies: [], origins: [{ origin: url, localStorage: [{ name: SESSION_KEY, value: JSON.stringify(session) }] }] };
}

/** Signs in through the sign-in screen. */
export async function signInOnScreen(page: Page, who: Person) {
  const { email, password } = person(who);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("navigation", { name: "Sections" })).toBeVisible();
}

type Values = Record<string, unknown>;
type App = { url: string; authUrl: string; database: string };

export const test = base.extend<
  {
    /** Console errors a test causes on purpose. */
    expectedErrors: RegExp[];
    watch: void;
    /** What the test starts with. */
    data: "sample" | "empty" | "large";
    fill: void;
    /** Who the test starts signed in as, or nobody. */
    signedInAs: Person | null;
    session: { access_token: string } | null;
    /** Adds a record without going through the screens, as whoever the test is signed in as. */
    add: (kind: string, values: Values) => Promise<{ id: number; name: string }>;
    /** A new browser window, signed in as someone else. */
    pageAs: (who: Person) => Promise<Page>;
  },
  { app: App }
>({
  app: [
    async ({}, use, worker) => {
      const database = newDatabase();
      const app = await startApp(5300 + worker.parallelIndex, database.path);
      await use({ url: app.url, authUrl: app.authUrl, database: database.path });
      await app.stop();
      database.remove();
    },
    { scope: "worker", timeout: 60_000 },
  ],
  baseURL: ({ app }, use) => use(app.url),
  data: ["sample", { option: true }],
  fill: [
    async ({ app, data }, use) => {
      execFileSync(PYTHON, ["-m", "backend.tests.browser_data", data], { env: withoutSupabase({ ACCOUNTABLE_DATABASE: app.database }) });
      await use();
    },
    { auto: true },
  ],
  signedInAs: ["pat", { option: true }],
  session: async ({ app, signedInAs }, use) => use(signedInAs && (await sessionFor(app.authUrl, signedInAs))),
  storageState: async ({ app, session }, use) => use(session ? storedSession(app.url, session) : undefined),
  request: async ({ playwright, baseURL, session }, use) => {
    const request = await playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: session ? { Authorization: `Bearer ${session.access_token}` } : {},
    });
    await use(request);
    await request.dispose();
  },
  expectedErrors: async ({}, use) => use([]),
  watch: [
    async ({ page, expectedErrors }, use) => {
      const problems = watchForProblems(page, expectedErrors);
      await use();
      expect(problems, "console errors, or requests to anywhere outside this computer").toEqual([]);
    },
    { auto: true },
  ],
  add: ({ request }, use) => use((kind, values) => addRecord(request, kind, values)),
  pageAs: async ({ browser, app }, use) => {
    const opened: Awaited<ReturnType<Browser["newContext"]>>[] = [];
    const watched: string[][] = [];
    await use(async (who) => {
      const context = await browser.newContext({
        baseURL: app.url,
        storageState: storedSession(app.url, await sessionFor(app.authUrl, who)),
      });
      opened.push(context);
      const page = await context.newPage();
      watched.push(watchForProblems(page));
      return page;
    });
    for (const context of opened) await context.close();
    expect(watched.flat(), "console errors in the other window").toEqual([]);
  },
});

export async function addRecord(request: APIRequestContext, kind: string, values: Values) {
  const response = await request.post(`/api/${kind}`, { data: values });
  expect(response.ok(), await response.text()).toBe(true);
  return response.json();
}

export function watchForProblems(page: Page, expectedErrors: RegExp[] = []) {
  const problems: string[] = [];
  const report = (problem: string) => expectedErrors.some((expected) => expected.test(problem)) || problems.push(problem);
  page.on("console", (message) => ["error", "warning"].includes(message.type()) && report(message.text()));
  page.on("pageerror", (error) => report(error.message));
  page.on("request", (request) => {
    const { protocol, hostname } = new URL(request.url());
    if (protocol.startsWith("http") && hostname !== "localhost") report(request.url());
  });
  return problems;
}

/** A date some days from today, as 2026-12-04. */
export function day(fromToday: number) {
  const date = new Date();
  date.setDate(date.getDate() + fromToday);
  return date.toLocaleDateString("sv"); // Swedish dates are written this way
}

export { expect };
