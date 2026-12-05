import { test as base, expect, type Page } from "@playwright/test";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PYTHON = join(".venv", ...(process.platform === "win32" ? ["Scripts", "python.exe"] : ["bin", "python"]));

/** Starts the app as a user would, on its own ports and with its own database. */
export async function startApp(port: number, database: string) {
  const child = spawn(process.execPath, ["scripts/dev.mjs"], {
    env: { ...process.env, ACCOUNTABLE_PORT: `${port}`, ACCOUNTABLE_API_PORT: `${port + 1000}`, ACCOUNTABLE_DATABASE: database },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const exited = new Promise((resolve) => child.on("exit", resolve));
  await new Promise<void>((resolve, reject) => {
    child.stdout.on("data", (text) => String(text).includes("ready") && resolve());
    child.on("exit", () => reject(new Error("The app didn't start")));
  });
  return {
    url: `http://localhost:${port}`,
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

type Values = Record<string, unknown>;

export const test = base.extend<
  {
    /** Console errors a test causes on purpose. */
    expectedErrors: RegExp[];
    watch: void;
    /** What the test starts with. */
    data: "sample" | "empty" | "large";
    fill: void;
    /** Adds a record without going through the screens. */
    add: (kind: string, values: Values) => Promise<{ id: number; name: string }>;
  },
  { app: { url: string; database: string } }
>({
  app: [
    async ({}, use, worker) => {
      const database = newDatabase();
      const app = await startApp(5300 + worker.parallelIndex, database.path);
      await use({ url: app.url, database: database.path });
      await app.stop();
      database.remove();
    },
    { scope: "worker", timeout: 60_000 },
  ],
  baseURL: ({ app }, use) => use(app.url),
  data: ["sample", { option: true }],
  fill: [
    async ({ app, data }, use) => {
      execFileSync(PYTHON, ["-m", "backend.tests.browser_data", data], {
        env: { ...process.env, ACCOUNTABLE_DATABASE: app.database },
      });
      await use();
    },
    { auto: true },
  ],
  expectedErrors: async ({}, use) => use([]),
  watch: [
    async ({ page, expectedErrors }, use) => {
      const problems = watchForProblems(page, expectedErrors);
      await use();
      expect(problems, "console errors, or requests to anywhere outside this computer").toEqual([]);
    },
    { auto: true },
  ],
  add: ({ request }, use) =>
    use(async (kind, values) => {
      const response = await request.post(`/api/${kind}`, { data: values });
      expect(response.ok(), await response.text()).toBe(true);
      return response.json();
    }),
});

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
