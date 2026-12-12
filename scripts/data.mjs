
import { localEnv, runSync, setup } from "./setup.mjs";

setup();

const command = ["run", "--no-sync", "python", "-m", "accountable.cli", ...process.argv.slice(2)];
process.exit(runSync("uv", command, { env: localEnv() }).status ?? 1);
