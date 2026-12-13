import type { Answer, ChatReply, Message, Pending, ToolCall, ToolReply } from "./queries";

export const SET_UP = { available: true, model: "openrouter/free" };
export const NOT_SET_UP_REPLY = { available: false, model: null };

export function call(name: string, label: string, args: Record<string, unknown>, id = `call_${name}`): ToolCall {
  const kind =
    name.startsWith("read") || name.startsWith("list") ? "read" : name.startsWith("mark_bill") ? "blocked" : "confirm";
  return { id, name, arguments: args, label, kind, link: null };
}

export function asked(...calls: ToolCall[]): Answer {
  return { role: "assistant", content: "", tool_calls: calls };
}

export function answered(content: string): Answer {
  return { role: "assistant", content, tool_calls: [] };
}

export function toolReply(called: ToolCall, chip: ToolReply["chip"], content: string): ToolReply {
  return { role: "tool", tool_call_id: called.id, chip, content };
}

export function reply(messages: Message[], pending: Pending | null = null, changed = false): ChatReply {
  return { messages, pending, changed };
}

export const READ_DEAL = { ...call("read_deal", "Read a deal", { deal_id: 12 }), link: "/deals/12" };
export const DEAL_READ = toolReply(READ_DEAL, "done", JSON.stringify({ id: 12, name: "Northwind renewal" }));

/** A read, then the answer. */
export const READ_REPLY = reply([asked(READ_DEAL), DEAL_READ, answered("Northwind renewal closes on Nov 20.")]);

export const MOVE = call("move_deal_stage", "Move deal stage", { deal_id: 12, stage: "negotiation" });
export const MOVE_CARD: Pending = {
  tool_call_id: MOVE.id,
  label: "Move deal stage",
  summary: "Move Northwind renewal from Proposal to Negotiation",
  fields: [{ name: "Stage", now: "Proposal", after: "Negotiation" }],
};

/** A change waiting for the person. */
export const CONFIRM_REPLY = reply([asked(MOVE)], MOVE_CARD);

/** What comes back once the change is confirmed. */
export const CONFIRMED_REPLY = reply(
  [toolReply(MOVE, "done", JSON.stringify({ id: 12, stage: "negotiation" })), answered("Moved it to Negotiation.")],
  null,
  true,
);

export const CANCELLED_REPLY = reply([
  toolReply(MOVE, "cancelled", "The person cancelled this change."),
  answered("All right, I've left it in Proposal."),
]);

export const MARK_PAID = call("mark_bill_paid", "Mark bill paid", { bill_id: 3 });
export const BLOCKED_WORDS =
  "The Copilot isn't allowed to mark a bill paid. You can record its payment on the bill's page.";

/** A blocked tool, refused with its words. */
export const BLOCKED_REPLY = reply([
  asked(MARK_PAID),
  toolReply(MARK_PAID, "blocked", BLOCKED_WORDS),
  answered("I'm not allowed to do that, but you can on the bill's page."),
]);

const MISSING = call("read_deal", "Read a deal", { deal_id: 999 }, "call_missing");

/** A tool whose route refused it. */
export const FAILED_REPLY = reply([
  asked(MISSING),
  toolReply(MISSING, "failed", "Deal not found"),
  answered("I couldn't find that deal."),
]);

export const BUSY = "The Copilot's model is busy right now. Try again in a minute.";
export const KEY_REFUSED = "The Copilot's OpenRouter key was refused.";
export const TOO_LONG = "This conversation is too long. Start a new one.";
export const COULDNT_ANSWER = "The Copilot couldn't answer that.";

/** Each of I20's failures, as the backend sends it. */
export const FAILURES = [
  { status: 503, detail: BUSY, button: "Try again" },
  { status: 503, detail: KEY_REFUSED, button: "Try again" },
  { status: 422, detail: TOO_LONG, button: "New conversation" },
  { status: 503, detail: COULDNT_ANSWER, button: "Try again" },
];
