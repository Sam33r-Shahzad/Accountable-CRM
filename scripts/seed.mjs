// Replaces all the data with the sample data, for everyone. Asks first, naming the database, unless it's run with --yes.
// Uses DATABASE_URL from .env, or the tests' own database when ACCOUNTABLE_DATABASE is set.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";

const root = join(import.meta.dirname, "..");
if (!process.env.ACCOUNTABLE_DATABASE && existsSync(join(root, ".env"))) process.loadEnvFile(join(root, ".env"));

let where = "the test database";
if (!process.env.ACCOUNTABLE_DATABASE) {
  try {
    where = new URL(process.env.DATABASE_URL ?? "").hostname;
  } catch {
    console.error("Accountable needs DATABASE_URL in the .env file, to know which database to reset. See docs/STATUS.md.");
    process.exit(1);
  }
}

if (!process.argv.includes("--yes")) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const cancel = () => {
    console.log("Nothing was changed.");
    process.exit();
  };
  terminal.on("close", cancel);
  const answer = await terminal.question(
    `This deletes all the data in ${where}, for everyone who uses Accountable, and brings back the sample data. Type yes to go ahead: `,
  );
  if (answer.trim().toLowerCase() !== "yes") cancel();
  terminal.off("close", cancel).close();
}
const result = spawnSync("uv", ["run", "--frozen", "python", "-m", "backend.crm.sample_data"], { cwd: root, stdio: "inherit" });
if (result.status === 0) console.log("The sample data is back. If Accountable is open in a browser, refresh the page.");
else console.error("The reset didn't work, so the data is as it was.");
process.exit(result.status ?? 1);
