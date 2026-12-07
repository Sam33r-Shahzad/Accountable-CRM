// Starts Accountable: installs missing libraries, then runs the backend and the frontend together.
// Uses only what comes with Node.js until the libraries are installed.
// With --test, it ignores .env and uses a fake sign-in and a throwaway database, so it never reaches Supabase.
import { spawn, spawnSync } from "node:child_process";
import { connect } from "node:net";
import { copyFileSync, existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FAKE_USERS, startFakeAuth } from "./fake-auth.mjs";

const root = join(import.meta.dirname, "..");
const port = Number(process.env.ACCOUNTABLE_PORT ?? 5173);
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000);
const authPort = Number(process.env.ACCOUNTABLE_AUTH_PORT ?? apiPort + 1000);
const testing = process.argv.includes("--test");
const SETTINGS = ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"];

function stop(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function run(command, args, problem) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit" });
  if (result.error?.code === "ENOENT") stop(`Accountable needs ${command}, which isn't installed. See course/SETUP.md.`);
  if (result.status !== 0) stop(problem);
}

function answers(port, host) {
  return new Promise((resolve) => {
    const socket = connect({ port, host, timeout: 1000 });
    const finish = (result) => () => (socket.destroy(), resolve(result));
    socket.on("connect", finish(true)).on("error", finish(false)).on("timeout", finish(false));
  });
}

if (testing) {
  for (const setting of SETTINGS) delete process.env[setting];
} else {
  // Settings already in the environment win over .env, which is how Render gives them.
  if (existsSync(join(root, ".env"))) process.loadEnvFile(join(root, ".env"));
  const missing = SETTINGS.filter((setting) => !process.env[setting]?.trim());
  if (missing.length) {
    stop(
      `Accountable needs ${missing.join(", ")} in the .env file, to reach Supabase. See docs/STATUS.md.\n` +
        "To try it without Supabase, with made-up people and data, run: npm run dev -- --test",
    );
  }
}

for (const wanted of testing ? [port, apiPort, authPort] : [port, apiPort]) {
  if ((await answers(wanted, "127.0.0.1")) || (await answers(wanted, "::1"))) {
    stop(
      `Port ${wanted} is already in use, so Accountable can't start.\n` +
        "It may already be running in another window. If not, close the program using that port and try again.",
    );
  }
}

// A copy of package-lock.json is kept with the libraries, to tell when they're out of date.
const wanted = join(root, "package-lock.json");
const installed = join(root, "node_modules", ".accountable-lock.json");
if (!existsSync(installed) || readFileSync(installed, "utf8") !== readFileSync(wanted, "utf8")) {
  console.log("Installing the app's libraries. This needs the internet, and happens only when they change.");
  run(
    process.execPath,
    [process.env.npm_execpath, "install", "--no-audit", "--no-fund"],
    "The libraries couldn't be installed. Check your internet connection and try again.",
  );
  copyFileSync(wanted, installed);
}
run("uv", ["sync", "--frozen", "--quiet"], "The Python libraries couldn't be installed. Check your internet connection and try again.");

if (testing) {
  const fake = await startFakeAuth(authPort);
  process.on("exit", () => fake.stop());
  process.env.SUPABASE_URL = fake.url;
  process.env.SUPABASE_PUBLISHABLE_KEY = "fake-publishable-key";
  process.env.ACCOUNTABLE_DATABASE ??= join(mkdtempSync(join(tmpdir(), "accountable-")), "test.db");
}

const python = join(root, ".venv", ...(process.platform === "win32" ? ["Scripts", "python.exe"] : ["bin", "python"]));
const backend = spawn(
  python,
  ["-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", String(apiPort), "--log-level", "warning"],
  { cwd: root, stdio: "inherit" },
);
let stopping = false;
backend.on("exit", () => (stopping ? process.exit() : stop("The backend stopped, so Accountable has too. The reason is above.")));
process.on("exit", () => backend.kill());
function end() {
  stopping = true;
  backend.kill(); // once it has stopped, so does this
}
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, end);

while (!(await answers(apiPort, "127.0.0.1"))) await new Promise((resolve) => setTimeout(resolve, 100));

const { createServer } = await import("vite");
const frontend = await createServer({
  root: join(root, "frontend"),
  logLevel: "warn",
  // A cache for each port, so the tests can run while the app is open.
  cacheDir: join(root, "node_modules", `.vite-${port}`),
  server: {
    host: "127.0.0.1",
    port,
    strictPort: true,
    cors: false,
    // The backend checks the address the browser used, so it's passed on unchanged.
    proxy: { "/api": { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false } },
  },
});
// Vite would exit by itself before the backend has stopped, leaving its port in use.
process.removeAllListeners("SIGTERM").on("SIGTERM", end);
await frontend.listen();
console.log(`\nAccountable is ready. Open http://localhost:${port}\nTo stop it, press Ctrl+C.\n`);
if (testing) {
  console.log("This is the test version: a fake sign-in, and made-up data that's gone when it stops. Sign in as:");
  for (const user of FAKE_USERS) console.log(`  ${user.email}  ${user.password}`);
  console.log();
}
