import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { APIRequestContext, Page } from "@playwright/test";

import { stackFor } from "../scripts/test-plan.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const stack = stackFor({
  slot: Number(process.env.ACCOUNTABLE_TEST_SLOT),
  worker: Number(process.env.TEST_PARALLEL_INDEX ?? 0),
  database: process.env.ACCOUNTABLE_DB!,
});
const stackEnv = { ...process.env, ACCOUNTABLE_DB: stack.database };

export const API = "/api";

export const SESSION_KEY = "accountable-session";

export const SIGNED_IN = { id: "teammate-alex-rivera", name: "Alex Rivera" };

function database(command: "seed" | "empty") {
  execFileSync("uv", ["run", "--no-sync", "python", "-m", "accountable.cli", command, "--yes"], {
    cwd: ROOT,
    env: stackEnv,
    stdio: "pipe",
  });
}

export function resetToSampleData() {
  database("seed");
}

export function emptyDatabase() {
  database("empty");
}

export function isoDay(offsetDays = 0) {
  const day = new Date();
  day.setDate(day.getDate() + offsetDays);
  const month = String(day.getMonth() + 1).padStart(2, "0");
  const date = String(day.getDate()).padStart(2, "0");
  return `${day.getFullYear()}-${month}-${date}`;
}

async function post<T>(request: APIRequestContext, route: string, data: unknown): Promise<T> {
  const reply = await request.post(`${API}${route}`, { data });
  if (!reply.ok()) throw new Error(`POST ${route} failed: ${reply.status()} ${await reply.text()}`);
  return reply.json();
}

export type Teammate = { id: string; name: string; email: string; initials: string };

export async function teammates(request: APIRequestContext): Promise<Teammate[]> {
  const reply = await request.get(`${API}/local/teammates`);
  if (!reply.ok()) throw new Error(`GET /local/teammates failed: ${reply.status()} ${await reply.text()}`);
  return reply.json();
}

export async function tokenFor(request: APIRequestContext, teammate: string) {
  const found = (await teammates(request)).find((each) => [each.id, each.name, each.email].includes(teammate));
  if (!found) throw new Error(`The local copy has no teammate called ${teammate}`);
  const { token } = await post<{ token: string }>(request, "/local/sign-in", { user_id: found.id });
  return token;
}

export async function signInAs(page: Page, teammate: string) {
  const token = await tokenFor(page.request, teammate);
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [SESSION_KEY, token]);
  await page.reload();
}

export async function chooseTeammate(page: Page, teammate: string) {
  await page.getByRole("button", { name: teammate }).click();
}

export function addOrganization(request: APIRequestContext, name: string, values: object = {}) {
  return post<{ id: number; name: string }>(request, "/organizations", { name, ...values });
}

export function addContact(request: APIRequestContext, name: string, organization_id: number, values: object = {}) {
  return post<{ id: number; name: string }>(request, "/contacts", { name, organization_id, ...values });
}

type DealFields = {
  organization_id: number;
  main_contact_id: number;
  stage?: string;
  value?: number;
  close_date?: string;
};

export function addDeal(request: APIRequestContext, name: string, fields: DealFields) {
  return post<{ id: number; name: string }>(request, "/deals", {
    name,
    value: 10000,
    stage: "new",
    close_date: isoDay(30),
    ...fields,
  });
}

export function addActivity(request: APIRequestContext, values: object) {
  return post<{ id: number }>(request, "/activities", values);
}

export async function addProduct(request: APIRequestContext, name: string, values: { active?: boolean } & object = {}) {
  const { active = true, ...fields } = values;
  const product = await post<{ id: number; name: string }>(request, "/products", {
    name,
    unit_price_cents: 10000,
    ...fields,
  });
  if (!active) {
    const reply = await request.patch(`${API}/products/${product.id}`, { data: { active: false } });
    if (!reply.ok()) throw new Error(`Archiving ${name} failed: ${reply.status()} ${await reply.text()}`);
  }
  return product;
}

type BillFields = {
  organization_id: number;
  bill_number?: string;
  bill_date?: string;
  due_date?: string;
  amount_cents?: number;
  tax_cents?: number;
  category?: string;
  notes?: string;
  paid_on?: string;
};

export function addBill(request: APIRequestContext, values: BillFields) {
  return post<{ id: number; bill_number: string; total_cents: number; paid_on: string | null }>(request, "/bills", {
    bill_number: "INV-0001",
    bill_date: isoDay(),
    amount_cents: 10000,
    category: "software",
    ...values,
  });
}

export async function setOpeningBalance(request: APIRequestContext, cents: number | null, on: string | null) {
  const reply = await request.patch(`${API}/settings`, {
    data: { opening_balance_cents: cents, opening_balance_on: on },
  });
  if (!reply.ok()) throw new Error(`PATCH /settings failed: ${reply.status()} ${await reply.text()}`);
}

export async function addLinkedDeal(request: APIRequestContext, name: string, deal: Partial<DealFields> = {}) {
  const organization = await addOrganization(request, `${name} Ltd`);
  const contact = await addContact(request, `${name} Contact`, organization.id);
  const added = await addDeal(request, name, {
    organization_id: organization.id,
    main_contact_id: contact.id,
    ...deal,
  });
  return { organization, contact, deal: added };
}

export async function findDeal(request: APIRequestContext, name: string) {
  const reply = await request.get(`${API}/deals`);
  const deals: { id: number; name: string; stage: string; organization_id: number | null }[] = await reply.json();
  const found = deals.find((deal) => deal.name === name);
  if (!found) throw new Error(`No deal is called ${name}`);
  return found;
}

export async function findProduct(request: APIRequestContext, name: string) {
  const reply = await request.get(`${API}/products`);
  const products: { id: number; name: string; unit_price_cents: number }[] = await reply.json();
  const found = products.find((product) => product.name === name);
  if (!found) throw new Error(`No product is called ${name}`);
  return found;
}

export type QuoteLineFields = { product_id: number; quantity: number; unit_price_cents: number };

export function addQuote(request: APIRequestContext, deal_id: number, lines: QuoteLineFields[]) {
  return post<{ id: number; number: string }>(request, "/quotes", { deal_id, lines });
}

export function sendQuote(request: APIRequestContext, id: number) {
  return post<{ id: number; number: string }>(request, `/quotes/${id}/send`, {});
}

export function pdfText(file: string) {
  return execFileSync("uv", ["run", "--no-sync", "python", "backend/tests/pdf_text.py", file], {
    cwd: ROOT,
    encoding: "utf8",
  });
}

export async function chooseInPicker(page: Page, label: string, name: string) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page
    .getByRole("dialog")
    .last()
    .getByPlaceholder(/^Search /)
    .fill(name);
  await page.getByRole("option", { name }).first().click();
}

export function column(page: Page, stage: string) {
  return page.getByTestId(`column-${stage}`);
}

export function card(page: Page, name: string) {
  return page.locator(`[data-deal="${name}"]`);
}

export async function cardOrder(page: Page, stage: string) {
  return column(page, stage)
    .locator("[data-deal]")
    .evaluateAll((cards) => cards.map((item) => item.getAttribute("data-deal")));
}

type Spot = { x: number; y: number };

export async function dragTo(page: Page, name: string, spot: Spot) {
  const box = (await card(page, name).boundingBox())!;
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 8, start.y + 8, { steps: 3 });
  await page.mouse.move(spot.x, spot.y, { steps: 12 });
  await page.mouse.move(spot.x, spot.y + 1);
  await page.mouse.up();
}

export async function dropAbove(page: Page, name: string, target: string) {
  const box = (await card(page, target).boundingBox())!;
  await dragTo(page, name, { x: box.x + box.width / 2, y: box.y + 4 });
}

export async function dropAtEnd(page: Page, name: string, stage: string) {
  await page.getByTestId(`cards-${stage}`).evaluate((list) => {
    list.scrollTop = list.scrollHeight;
  });
  const box = (await column(page, stage).boundingBox())!;
  await dragTo(page, name, { x: box.x + box.width / 2, y: box.y + box.height - 20 });
}

export async function savedMove(page: Page, name: string, move: () => Promise<void>) {
  const id = await card(page, name).getAttribute("data-deal-id");
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" && new URL(response.url()).pathname === `/api/deals/${id}/move`,
  );
  await move();
  const reply = await saved;
  if (!reply.ok()) throw new Error(`Moving ${name} failed: ${reply.status()} ${await reply.text()}`);
}

export async function pressKeys(page: Page, ...keys: string[]) {
  for (const key of keys) {
    await page.keyboard.press(key);
    await page.waitForTimeout(80);
  }
}

export const COPY_WEB_PORT = stack.copyWebPort;
export const COPY_API_PORT = stack.copyApiPort;
export const COPY_URL = `http://127.0.0.1:${COPY_WEB_PORT}`;
export const COPY_ADDRESS = `http://localhost:${COPY_WEB_PORT}`;

export type AppCopy = {
  output: () => string;
  stop: (signal?: NodeJS.Signals) => Promise<number | null>;
};

export function makeCopyFolder() {
  const folder = mkdtempSync(path.join(tmpdir(), "accountable-copy-"));
  return {
    folder,
    database: path.join(folder, "copy.db"),
    remove: () => rmSync(folder, { recursive: true, force: true }),
  };
}

export function copyEnv(database: string, extra: Record<string, string> = {}) {
  return {
    ...process.env,
    ACCOUNTABLE_DB: database,
    ACCOUNTABLE_WEB_PORT: String(COPY_WEB_PORT),
    ACCOUNTABLE_API_PORT: String(COPY_API_PORT),
    ACCOUNTABLE_VITE_CACHE: `${database}.vite`,
    ...extra,
  };
}

function trackedProcess(child: ChildProcess) {
  let output = "";
  child.stdout?.on("data", (chunk) => (output += chunk));
  child.stderr?.on("data", (chunk) => (output += chunk));
  const exited = new Promise<number | null>((resolve) => child.on("exit", (code) => resolve(code)));
  return { output: () => output, exited };
}

export function runDevScript(env: NodeJS.ProcessEnv) {
  const child = spawn(process.execPath, ["scripts/dev.mjs"], { cwd: ROOT, env, stdio: ["ignore", "pipe", "pipe"] });
  return { child, ...trackedProcess(child) };
}

export async function startCopy(database: string, extra: Record<string, string> = {}): Promise<AppCopy> {
  const { child, output, exited } = runDevScript(copyEnv(database, extra));
  const deadline = Date.now() + 60_000;
  while (!output().includes("Accountable is running at")) {
    if (Date.now() > deadline || child.exitCode !== null) {
      child.kill("SIGINT");
      await exited;
      throw new Error(`The copy didn't start:\n${output()}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return {
    output,
    stop: (signal = "SIGINT") => {
      child.kill(signal);
      return exited;
    },
  };
}

export function portIsOpen(port: number) {
  return new Promise<boolean>((resolve) => {
    const socket = net.connect(port, "127.0.0.1");
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

export function dataCommand(database: string, command: "seed" | "empty", extra: string[] = [], input?: string) {
  try {
    return execFileSync("npm", ["run", "--silent", command, "--", ...extra], {
      cwd: ROOT,
      env: copyEnv(database),
      input: input ?? "",
      stdio: ["pipe", "pipe", "pipe"],
      encoding: "utf8",
    });
  } catch (error) {
    return (error as { stdout?: string }).stdout ?? "";
  }
}

const HOLD_WRITES = `
import os, sqlite3, sys
connection = sqlite3.connect(os.environ["ACCOUNTABLE_DB"], isolation_level=None)
connection.execute("BEGIN IMMEDIATE")
print("locked", flush=True)
sys.stdin.read()
connection.execute("COMMIT")
`;

export async function holdDatabaseWrites() {
  const child = spawn("uv", ["run", "--no-sync", "python", "-c", HOLD_WRITES], {
    cwd: ROOT,
    env: stackEnv,
    stdio: ["pipe", "pipe", "inherit"],
  });
  await new Promise<void>((resolve) => child.stdout!.once("data", () => resolve()));
  return () => child.stdin!.end();
}

export function fillToLimits() {
  execFileSync("uv", ["run", "--no-sync", "python", "backend/tests/limits_data.py"], {
    cwd: ROOT,
    env: stackEnv,
    stdio: "pipe",
  });
}

export async function holdOver(page: Page, name: string, spot: Spot) {
  const box = (await card(page, name).boundingBox())!;
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 8, start.y + 8, { steps: 3 });
  await page.mouse.move(spot.x, spot.y, { steps: 12 });
  await page.mouse.move(spot.x, spot.y + 1);
}

type DraftLine = { product_id: number; quantity?: number; unit_price_cents?: number; description?: string | null };
type Invoice = { id: number; number: string | null; total_cents: number; owed_cents: number };

export function startInvoice(request: APIRequestContext, dealId: number) {
  return post<Invoice>(request, "/invoices", { deal_id: dealId });
}

export async function saveDraft(request: APIRequestContext, invoiceId: number, body: { lines: DraftLine[] }) {
  const reply = await request.patch(`${API}/invoices/${invoiceId}`, { data: body });
  if (!reply.ok()) throw new Error(`Saving draft ${invoiceId} failed: ${reply.status()} ${await reply.text()}`);
  return (await reply.json()) as Invoice;
}

export function issueInvoice(request: APIRequestContext, invoiceId: number, body: { lines?: DraftLine[] } = {}) {
  return post<Invoice>(request, `/invoices/${invoiceId}/issue`, body);
}

export async function addIssuedInvoice(request: APIRequestContext, name: string, unitPriceCents = 100000) {
  const linked = await addLinkedDeal(request, name, { stage: "won", close_date: isoDay() });
  const product = await addProduct(request, `${name} product`, { unit_price_cents: unitPriceCents });
  const draft = await startInvoice(request, linked.deal.id);
  const invoice = await issueInvoice(request, draft.id, { lines: [{ product_id: product.id }] });
  return { ...linked, product, invoice };
}

/** What this worker's stand-in model does next: an answer, tool calls, or a failure such as a 429. */
export type ModelStep = string | { calls: [string, Record<string, unknown>][] } | { status: number };

const MODEL_URL = `http://127.0.0.1:${stack.modelPort}`;

/** Scripts this worker's stand-in for OpenRouter, so the test says what the model will do, in order. */
export async function scriptModel(...steps: ModelStep[]) {
  const reply = await fetch(`${MODEL_URL}/script`, { method: "POST", body: JSON.stringify({ steps }) });
  if (!reply.ok) throw new Error(`Scripting the stand-in model failed: ${reply.status}`);
}

/** What the backend sent the stand-in model since the last script. */
export async function modelRequests(): Promise<{ messages: { role: string; content: string | null }[] }[]> {
  return (await fetch(`${MODEL_URL}/requests`)).json();
}
