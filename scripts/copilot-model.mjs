// The end-to-end tests' stand-in for OpenRouter, one per worker, so no test ever reaches it.
// Each test posts a script to /script saying what the model will do, and the backend's
// requests to /chat/completions are answered from it, in order:
//   "text"                                  an answer
//   { calls: [["read_deals", { text }]] }   tool calls
//   { status: 429 }                         a failure, with Retry-After: 0 so the retries don't wait
// GET /requests gives what the backend sent since the last script. Node built-ins only.
import { createServer } from "node:http";

import { STAND_IN_KEY } from "./test-plan.mjs";

const NO_SCRIPT = "The stand-in model has no script for this.";

const port = Number(process.argv[2]);
let script = [];
let requests = [];
let calls = 0;

function send(response, status, body, headers = {}) {
  response.writeHead(status, { "content-type": "application/json", ...headers });
  response.end(JSON.stringify(body));
}

async function bodyOf(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
}

function message(step) {
  if (typeof step === "string") return { role: "assistant", content: step };
  calls += 1;
  const toolCalls = step.calls.map(([name, args], index) => ({
    id: `call_${calls}_${index}`,
    type: "function",
    function: { name, arguments: JSON.stringify(args ?? {}) },
  }));
  return { role: "assistant", content: null, tool_calls: toolCalls };
}

function answer(response, sent) {
  requests.push(sent);
  const step = script.shift() ?? NO_SCRIPT;
  if (typeof step === "object" && "status" in step) {
    send(response, step.status, { error: { code: step.status, message: "Stand-in failure" } }, { "retry-after": "0" });
    return;
  }
  send(response, 200, { choices: [{ message: message(step) }] });
}

const server = createServer(async (request, response) => {
  try {
    const { pathname } = new URL(request.url ?? "/", "http://127.0.0.1");
    if (request.method === "GET" && pathname === "/health") return send(response, 200, { ok: true });
    if (request.method === "GET" && pathname === "/requests") return send(response, 200, requests);
    if (request.method === "POST" && pathname === "/script") {
      script = (await bodyOf(request)).steps ?? [];
      requests = [];
      return send(response, 200, { ok: true });
    }
    if (request.method === "POST" && pathname === "/chat/completions") {
      if (request.headers.authorization !== `Bearer ${STAND_IN_KEY}`) {
        return send(response, 401, { error: { code: 401, message: "No such key" } });
      }
      return answer(response, await bodyOf(request));
    }
    send(response, 404, { error: { message: "Not found" } });
  } catch (error) {
    send(response, 500, { error: { message: String(error) } });
  }
});

server.listen(port, "127.0.0.1");
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.close(() => process.exit(0)));
