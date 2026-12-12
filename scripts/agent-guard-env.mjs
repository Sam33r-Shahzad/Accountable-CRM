
import { readFileSync } from "node:fs";

import { envGuardReply } from "./agent-hooks.mjs";

const reply = envGuardReply(JSON.parse(readFileSync(0, "utf8")));
if (reply) console.log(JSON.stringify(reply));
