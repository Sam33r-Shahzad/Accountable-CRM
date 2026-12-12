
import { runChecks } from "./checks.mjs";

await runChecks({ withCodeChecks: false, withBrowserTests: true });
