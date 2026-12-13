import { useQuery } from "@tanstack/react-query";

import { api } from "../lib/api";

export const MAX_QUESTION = 2000;
export const NOT_SET_UP = "The Copilot isn't set up on this copy of Accountable.";
export const TOO_LONG = "This conversation is too long. Start a new one.";
export const ALREADY_ANSWERED = "That change has already been answered.";
export const SENT_TO_OPENROUTER = "What you ask, and the records used to answer it, are sent to OpenRouter.";

export type ToolKind = "read" | "confirm" | "blocked";
export type ToolChip = "done" | "cancelled" | "blocked" | "failed";

export type ToolCall = {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  label?: string | null;
  kind?: ToolKind | null;
  link?: string | null;
};

export type Question = { role: "user"; content: string };
export type Answer = { role: "assistant"; content: string; tool_calls: ToolCall[] };
export type ToolReply = { role: "tool"; tool_call_id: string; chip: ToolChip; content: string };
export type Message = Question | Answer | ToolReply;

export type CardField = { name: string; now: string | null; after: string };
export type Pending = { tool_call_id: string; label: string; summary: string; fields: CardField[] };
export type Decision = { tool_call_id: string; confirmed: boolean };

export type ChatReply = { messages: Message[]; pending: Pending | null; changed: boolean };
export type CopilotStatus = { available: boolean; model: string | null };

export const STATUS_KEY = ["copilot"];

/** Whether this copy has a key, read once per session (I19). */
export function useCopilotStatus() {
  return useQuery({
    queryKey: STATUS_KEY,
    queryFn: () => api<CopilotStatus>("/copilot"),
    staleTime: Infinity,
  });
}

export function sendChat(messages: Message[], decision?: Decision) {
  return api<ChatReply>("/copilot/chat", { method: "POST", body: { messages, decision: decision ?? null } });
}
