
import { readFileSync } from "node:fs";

import { readOnlyGuardReply } from "./agent-hooks.mjs";

const reply = readOnlyGuardReply(JSON.parse(readFileSync(0, "utf8")));
if (reply) console.log(JSON.stringify(reply));
