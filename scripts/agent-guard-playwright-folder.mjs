
import { readFileSync } from "node:fs";

import { playwrightFolderGuardReply } from "./agent-hooks.mjs";

const reply = playwrightFolderGuardReply(JSON.parse(readFileSync(0, "utf8")));
if (reply) console.log(JSON.stringify(reply));
