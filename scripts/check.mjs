// Runs every check: formatting, linting, types, secrets, then all the tests with coverage.
// `--quick` leaves out the end-to-end tests. Each check runs even if an earlier one fails, and it fails if any failed.
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const quick = process.argv.includes("--quick");
const library = (path) => join(root, "node_modules", path);
const node = (path, ...args) => ({ command: process.execPath, args: [library(path), ...args] });

const checks = [
  { name: "Prettier", ...node("prettier/bin/prettier.cjs", "--check", ".") },
  { name: "ESLint", ...node("eslint/bin/eslint.js", ".", "--max-warnings=0") },
  { name: "ruff format", command: "uv", args: ["run", "ruff", "format", "--check", "backend"] },
  { name: "ruff check", command: "uv", args: ["run", "ruff", "check", "backend"] },
  // `typescript` is TypeScript 6, for typescript-eslint. This is TypeScript 7's tsc.
  { name: "tsc", ...node("@typescript/native/bin/tsc", "--noEmit", "-p", "frontend") },
  { name: "ty", command: "uv", args: ["run", "ty", "check", "backend"] },
  { name: "gitleaks files", command: "gitleaks", args: ["dir", ".", "--no-banner", "--redact"] },
  { name: "gitleaks history", command: "gitleaks", args: ["git", ".", "--no-banner", "--redact"] },
  {
    name: quick ? "Tests (no end-to-end)" : "Tests",
    command: process.execPath,
    args: [join(root, "scripts/test.mjs"), ...(quick ? ["--quick"] : [])],
  },
];

for (const check of checks) {
  console.log(`\n=== ${check.name} ===\n`);
  const start = Date.now();
  const run = spawnSync(check.command, check.args, { cwd: root, stdio: "inherit" });
  if (run.error?.code === "ENOENT") {
    console.error(`${check.command} isn't installed. See "How to use it" in docs/STATUS.md.`);
  } else if (run.error) {
    console.error(run.error.message);
  }
  check.passed = run.status === 0;
  check.seconds = (Date.now() - start) / 1000;
}

const passed = checks.every((check) => check.passed);
console.log("\n=== Checks ===\n");
for (const check of checks) console.log(`${check.passed ? "PASSED" : "FAILED"}  ${check.name.padEnd(22)} ${check.seconds.toFixed(0)}s`);
console.log(`\n${passed ? "All checks passed." : "Some checks failed."}\n`);
process.exit(passed ? 0 : 1);
