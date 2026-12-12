
import { runChecks } from "./checks.mjs";

await runChecks({
  withCodeChecks: true,
  withBrowserTests: !process.argv.includes("--quick"),
  failuresOnly: process.argv.includes("--failures-only"),
});
