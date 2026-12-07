// Runs the built app the way Render does: FastAPI serves the page and the API together, on one port.
// Reads .env, as Render reads the settings entered there. Run `npm run build` first.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
if (existsSync(join(root, ".env"))) process.loadEnvFile(join(root, ".env"));
const missing = ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"].filter((setting) => !process.env[setting]?.trim());
if (missing.length) {
  console.error(`\nAccountable needs ${missing.join(", ")} in the .env file, to reach Supabase. See docs/STATUS.md.\n`);
  process.exit(1);
}
if (!existsSync(join(root, "frontend", "dist", "index.html"))) {
  console.error("\nThe app hasn't been built yet. Run npm run build first.\n");
  process.exit(1);
}

const port = process.env.PORT ?? "8000";
console.log(
  `\nStarting Accountable as Render runs it. Open http://localhost:${port} once it says it's running. Press Ctrl+C to stop it.\n`,
);
const server = spawn("uv", ["run", "--no-sync", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", port], {
  cwd: root,
  stdio: "inherit",
});
server.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill(signal));
