import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { stripVTControlCharacters } from "node:util";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
if (input.stop_hook_active) process.exit(0);

const run = spawnSync("npm", ["run", "check:quick"], {
  cwd: join(import.meta.dirname, "..", ".."),
  encoding: "utf8",
  shell: process.platform === "win32",
  maxBuffer: 64 * 1024 * 1024,
});
if (run.status === 0) process.exit(0);

const output = stripVTControlCharacters(`${run.stdout ?? ""}${run.stderr ?? ""}${run.error?.message ?? ""}`);
const lines = output.trimEnd().split("\n");
const tail = lines.length > 150 ? ["(earlier output cut)", ...lines.slice(-150)] : lines;
console.log(
  JSON.stringify({
    decision: "block",
    reason: `npm run check:quick failed. Fix what it found without weakening any rule, then finish.\n\n${tail.join("\n")}`,
  }),
);
