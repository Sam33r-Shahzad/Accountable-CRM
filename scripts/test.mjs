// Runs every test: backend, frontend, end-to-end, then speed. Each runs even if an earlier one fails.
// The backend and frontend unit tests fail if their coverage is under 80%, set in pyproject.toml and frontend/vite.config.ts.
// `--quick` leaves out the end-to-end and speed tests. Writes test-report/index.html, and fails if anything failed.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { stripVTControlCharacters } from "node:util";

const root = join(import.meta.dirname, "..");
const frontend = join(root, "frontend");
const folder = join(root, "test-report");
const results = (name) => join(folder, `${name}.xml`);
const quick = process.argv.includes("--quick");
const library = (path) => join(root, "node_modules", path);

const suites = [
  {
    name: "Backend",
    file: results("backend"),
    command: "uv",
    args: ["run", "pytest", `--junitxml=${results("backend")}`, "--cov", "--cov-report=term"],
  },
  {
    name: "Frontend",
    file: results("frontend"),
    command: process.execPath,
    args: [
      library("vitest/vitest.mjs"),
      "run",
      "--coverage",
      "--reporter=default",
      "--reporter=junit",
      `--outputFile.junit=${results("frontend")}`,
    ],
    cwd: frontend,
  },
  {
    name: "End-to-end",
    file: results("end-to-end"),
    command: process.execPath,
    args: [library("@playwright/test/cli.js"), "test", "--project=app", "--reporter=list,junit"],
    env: { PLAYWRIGHT_JUNIT_OUTPUT_FILE: results("end-to-end") },
    browser: true,
  },
  {
    name: "Speed",
    file: results("speed"),
    command: process.execPath,
    args: [library("@playwright/test/cli.js"), "test", "--project=speed", "--reporter=list,junit"],
    env: { PLAYWRIGHT_JUNIT_OUTPUT_FILE: results("speed") },
    browser: true,
  },
].filter((suite) => !(quick && suite.browser));

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** Reads the results each test tool writes in the same format, JUnit XML. Its text is already safe to put in HTML. */
function readTests(file) {
  if (!file || !existsSync(file)) return [];
  const xml = readFileSync(file, "utf8").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, text) => escape(text));
  return [...xml.matchAll(/<testcase\b((?:[^">]|"[^"]*")*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g)].map(([, about, inside = ""]) => {
    const get = (name) => about.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? "";
    const problem = inside.match(/<(?:failure|error)\b((?:[^">]|"[^"]*")*?)(?:\/>|>([\s\S]*?)<\/(?:failure|error)>)/);
    return {
      name: get("name"),
      group: get("classname"),
      seconds: Number(get("time")),
      outcome: problem ? "failed" : /<skipped\b/.test(inside) ? "skipped" : "passed",
      problem: problem && stripVTControlCharacters(problem[2] || problem[1]).trim(),
    };
  });
}

// No test may reach Supabase, whatever the shell has set.
const withoutSupabase = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"].includes(name)),
);

rmSync(folder, { recursive: true, force: true });
mkdirSync(folder);

for (const suite of suites) {
  console.log(`\n=== ${suite.name} ===\n`);
  const start = Date.now();
  const run = spawnSync(suite.command, suite.args, {
    cwd: suite.cwd ?? root,
    env: { ...withoutSupabase, ...suite.env },
    stdio: "inherit",
  });
  if (run.error) console.error(run.error.message);
  suite.seconds = (Date.now() - start) / 1000;
  suite.tests = readTests(suite.file);
  // A suite that should have results but has none didn't really run.
  suite.passed = run.status === 0 && (!suite.file || suite.tests.length > 0);
}

const count = (suite, outcome) => suite.tests.filter((test) => test.outcome === outcome).length;
const summary = (suite) =>
  suite.tests.length
    ? ["passed", "failed", "skipped"]
        .filter((outcome) => count(suite, outcome))
        .map((outcome) => `${count(suite, outcome)} ${outcome}`)
        .join(", ")
    : suite.passed
      ? "no problems"
      : "see the output in the terminal";
const passed = suites.every((suite) => suite.passed);

const row = (test) => `<li class="${test.outcome}"><b>${test.outcome}</b> ${test.name}
  <small>${test.group} ${test.seconds.toFixed(1)}s</small>${test.problem ? `<pre>${test.problem}</pre>` : ""}</li>`;
writeFileSync(
  join(folder, "index.html"),
  `<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Accountable tests: ${passed ? "passed" : "failed"}</title>
<style>
body { max-width: 960px; margin: 32px auto; padding: 0 24px; background: #f0f4f5; color: #073b4c; font: 14px/20px system-ui, sans-serif; }
details { margin: 12px 0; padding: 16px 24px; border-radius: 16px; background: #fff; }
summary { cursor: pointer; font-size: 16px; font-weight: 600; }
ul { padding: 0; list-style: none; } li { padding: 4px 0; } small, summary span { color: #4a6b78; font-weight: 400; }
b { color: #04795b; } .failed > b, .failed > summary b { color: #b81e46; } .skipped > b { color: #4a6b78; }
pre { overflow: auto; padding: 12px; border-radius: 8px; background: #f0f4f5; }
</style>
<h1>${passed ? "All tests passed" : "Some tests failed"}</h1>
<p>${new Date().toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</p>
${suites
  .map(
    (suite) => `<details class="${suite.passed ? "passed" : "failed"}" ${suite.passed ? "" : "open"}>
<summary><b>${suite.passed ? "Passed" : "Failed"}</b> ${suite.name} <span>${summary(suite)}, ${suite.seconds.toFixed(0)}s</span></summary>
<ul>${suite.tests
      .toSorted((a, b) => (b.outcome === "failed") - (a.outcome === "failed"))
      .map(row)
      .join("\n")}</ul></details>`,
  )
  .join("\n")}
</html>
`,
);

console.log("\n=== Report ===\n");
for (const suite of suites) console.log(`${suite.passed ? "PASSED" : "FAILED"}  ${suite.name.padEnd(15)} ${summary(suite)}`);
console.log(`\n${passed ? "All tests passed." : "Some tests failed."} Full report: ${join(folder, "index.html")}\n`);
process.exit(passed ? 0 : 1);
