// Claude Code PreToolUse hook: blocks any edit to a .env file, which holds secrets.
// File tools are matched by path. Shell commands are matched by what they do to a .env file,
// such as redirecting into it, so reading one with a command is still allowed.
import { readFileSync } from "node:fs";
import { basename } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const tool = input.tool_input ?? {};

const ENV = String.raw`(?:^|[\s"'=/])\.env(?=$|[\s"';|&)])`;
const WRITES = [
  String.raw`>{1,2}\s*["']?(?:\S*/)?\.env(?=$|[\s"';|&)])`, // > .env, >> .env
  String.raw`\b(?:tee|truncate|rm|unlink|shred)\b[^;|&]*${ENV}`, // tee .env, rm .env
  String.raw`\b(?:sed|perl)\b[^;|&]*\s-\w*i[^;|&]*${ENV}`, // sed -i ... .env
  String.raw`\b(?:cp|mv|ln|install|rsync)\b[^;|&]*${ENV}\s*(?:$|[;|&)])`, // cp x .env (the last argument)
  String.raw`\b(?:writeFile|appendFile|open)\w*\([^)]*\.env\b`, // node -e / python -c writing it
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
