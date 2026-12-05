// Replaces all the data with the sample data. Asks first, unless it's run with --yes.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";

if (!process.argv.includes("--yes")) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const cancel = () => {
    console.log("Nothing was changed.");
    process.exit();
  };
  terminal.on("close", cancel);
  const answer = await terminal.question("This deletes everything in Accountable and brings back the sample data. Type yes to go ahead: ");
  if (answer.trim().toLowerCase() !== "yes") cancel();
  terminal.off("close", cancel).close();
}
const result = spawnSync("uv", ["run", "--frozen", "python", "-m", "backend.crm.sample_data"], {
  cwd: join(import.meta.dirname, ".."),
  stdio: "inherit",
});
if (result.status === 0) console.log("The sample data is back. If Accountable is open in your browser, refresh the page.");
else console.error("The reset didn't work, so your data is as it was.");
process.exit(result.status ?? 1);
