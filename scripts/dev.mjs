// Starts Accountable: installs missing libraries, then runs the backend and the frontend together.
// Uses only what comes with Node.js until the libraries are installed.
import { spawn, spawnSync } from "node:child_process";
import { connect } from "node:net";
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const port = Number(process.env.ACCOUNTABLE_PORT ?? 5173);
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000);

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

for (const wanted of [port, apiPort]) {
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
