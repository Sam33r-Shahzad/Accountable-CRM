import { realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

import {
  ROOT,
  SHARED_SETTINGS,
  copilotSettings,
  envFileText,
  localEnv,
  runSync,
  setup,
  start,
  stop,
  stopIfTaken,
  waitUntilReady,
} from "./setup.mjs";

export const PORT = 8000;

export function readSettings(shell, envFileText = "") {
  const fromFile = parseEnv(envFileText);
  const settings = {};
  for (const name of SHARED_SETTINGS) {
    const value = [shell[name], fromFile[name]].find((candidate) => candidate?.trim());
    if (value) settings[name] = value;
  }
  return { settings, missing: SHARED_SETTINGS.filter((name) => !settings[name]) };
}

export function missingMessage(missing) {
  const names = missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(", ")} and ${missing.at(-1)}`;
  return `npm start needs ${names}. Add ${missing.length === 1 ? "it" : "them"} to .env, as docs/STATUS.md explains, and try again.`;
}

export function buildEnv(settings, shell = process.env) {
  const withoutVite = Object.entries(localEnv(shell)).filter(([name]) => !name.toUpperCase().startsWith("VITE_"));
  return {
    ...Object.fromEntries(withoutVite),
    VITE_SUPABASE_URL: settings.SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: settings.SUPABASE_PUBLISHABLE_KEY,
  };
}

// The backend's environment: the shell, the three settings, and the Copilot's two from the shell or .env (C10).
export function backendEnv(settings, shell = process.env, fileText = "") {
  return { ...shell, ...settings, ...copilotSettings(shell, fileText) };
}

export function backendCommand(host, port) {
  return [
    "run",
    "--no-sync",
    "uvicorn",
    "accountable.main:app",
    "--host",
    host,
    "--port",
    String(port),
    "--workers",
    "1",
  ];
}

function settingsOrStop() {
  const { settings, missing } = readSettings(process.env, envFileText());
  if (missing.length > 0) stop(missingMessage(missing));
  return settings;
}

function build(settings) {
  console.log("Building the frontend.");
  const vite = path.join(ROOT, "node_modules", "vite", "bin", "vite.js");
  const built = runSync(process.execPath, [vite, "build", "frontend", "--logLevel", "warn"], {
    env: buildEnv(settings),
  });
  if (built.status !== 0) stop("Couldn't build the frontend.");
}

async function main() {
  const settings = settingsOrStop();
  setup();
  await stopIfTaken(PORT);
  build(settings);

  console.log("Starting the shared app. The first start against an empty database also adds the sample data.");
  const server = start("uv", backendCommand("127.0.0.1", PORT), {
    env: backendEnv(settings, process.env, envFileText()),
  });
  let running = true;
  server.on("exit", (code) => {
    running = false;
    process.exit(code ?? 0);
  });
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => server.kill(signal));
  }

  if (await waitUntilReady([`http://127.0.0.1:${PORT}/`], () => running)) {
    console.log(`\nAccountable is running at http://localhost:${PORT}`);
    console.log("This is the team's shared app: anything you change here changes the team's data.");
    console.log("Keep this window open while you use it. Press Ctrl+C to stop.\n");
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
