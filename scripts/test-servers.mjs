import { mkdirSync } from "node:fs";
import path from "node:path";

import { ROOT, isReady, localEnv, runSync, start } from "./setup.mjs";
import { READY, STAND_IN_KEY, stackFor } from "./test-plan.mjs";

const WAIT_MS = 60_000;

const vite = path.join(ROOT, "node_modules", "vite", "bin", "vite.js");
const model = path.join(ROOT, "scripts", "copilot-model.mjs");
const workers = Number(process.env.ACCOUNTABLE_TEST_WORKERS);
const slot = Number(process.env.ACCOUNTABLE_TEST_SLOT);
const servers = [];

function stopEverything(message) {
  console.error(message);
  for (const { child } of servers) child.kill();
  process.exit(1);
}

if (runSync(process.execPath, [vite, "optimize", "frontend", "--logLevel", "warn"]).status !== 0) {
  stopEverything("Couldn't prepare the frontend for the tests.");
}

for (let index = 0; index < workers; index += 1) {
  const stack = stackFor({ slot, worker: index, database: process.env.ACCOUNTABLE_DB });
  mkdirSync(path.dirname(stack.database), { recursive: true });
  const env = {
    ...localEnv(),
    ACCOUNTABLE_DB: stack.database,
    ACCOUNTABLE_WEB_PORT: String(stack.webPort),
    ACCOUNTABLE_API_PORT: String(stack.apiPort),
    // The Copilot talks to this worker's stand-in model, never to OpenRouter.
    OPENROUTER_API_KEY: STAND_IN_KEY,
    ACCOUNTABLE_OPENROUTER_URL: `http://127.0.0.1:${stack.modelPort}`,
  };
  const apiPort = String(stack.apiPort);
  const backend = [
    "run",
    "--no-sync",
    "uvicorn",
    "accountable.main:app",
    "--host",
    "127.0.0.1",
    "--port",
    apiPort,
    "--log-level",
    "warning",
  ];
  servers.push(
    {
      url: `http://127.0.0.1:${stack.modelPort}/health`,
      child: start(process.execPath, [model, String(stack.modelPort)], { env: localEnv() }),
    },
    { url: `http://127.0.0.1:${apiPort}/api/meta`, child: start("uv", backend, { env }) },
    {
      url: `http://127.0.0.1:${stack.webPort}/`,
      child: start(process.execPath, [vite, "frontend", "--logLevel", "warn"], { env }),
    },
  );
}

for (const { child, url } of servers) {
  child.on("exit", () => stopEverything(`The test server for ${url} stopped. Is something else using that port?`));
}

async function isUp(url) {
  try {
    return isReady(await fetch(url));
  } catch {
    return false;
  }
}

async function waitFor(url) {
  const deadline = Date.now() + WAIT_MS;
  while (!(await isUp(url))) {
    if (Date.now() > deadline) stopEverything(`The test server for ${url} didn't start in time.`);
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

await Promise.all(servers.map(({ url }) => waitFor(url)));
console.log(READY);
