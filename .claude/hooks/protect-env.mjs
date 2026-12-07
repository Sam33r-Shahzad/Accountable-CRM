import { readFileSync } from "node:fs";
import { basename } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const tool = input.tool_input ?? {};

const ENV = String.raw`(?:^|[\s"'=/])\.env(?=$|[\s"';|&)])`;
const WRITES = [
  String.raw`>{1,2}\s*["']?(?:\S*/)?\.env(?=$|[\s"';|&)])`,
  String.raw`\b(?:tee|truncate|rm|unlink|shred)\b[^;|&]*${ENV}`,
  String.raw`\b(?:sed|perl)\b[^;|&]*\s-\w*i[^;|&]*${ENV}`,
  String.raw`\b(?:cp|mv|ln|install|rsync)\b[^;|&]*${ENV}\s*(?:$|[;|&)])`,
  String.raw`\b(?:writeFile|appendFile|open)\w*\([^)]*\.env\b`,
];

const editsEnvFile = [tool.file_path, tool.notebook_path].some((path) => path && basename(path) === ".env");
const command = typeof tool.command === "string" ? tool.command : "";
const editsEnvInShell = WRITES.some((pattern) => new RegExp(pattern).test(command));

if (editsEnvFile || editsEnvInShell) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: ".env holds secrets and is only edited by hand. Ask the user to make this change themselves.",
      },
    }),
  );
}
