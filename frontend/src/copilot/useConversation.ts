import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";

import { ApiError } from "../lib/api";
import {
  ALREADY_ANSWERED,
  STATUS_KEY,
  TOO_LONG,
  sendChat,
  type Decision,
  type Message,
  type Pending,
  type Question,
} from "./queries";

type Sent = { messages: Message[]; decision?: Decision };

export type Failure = { message: string; startOver: boolean };

/**
 * The conversation, kept in React state and nowhere else, so a reload or signing out ends it (I7, I3).
 * Each request sends the whole conversation, and nothing is added to it until a reply arrives,
 * so a failure never shows half an answer (I20).
 */
export function useConversation() {
  const client = useQueryClient();
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const conversation = useRef(0);
  const sending = useRef(false);
  const chat = useMutation({ mutationFn: ({ messages: sent, decision }: Sent) => sendChat(sent, decision) });

  async function send(sent: Sent) {
    if (sending.current) return;
    sending.current = true;
    const started = conversation.current;
    try {
      const reply = await chat.mutateAsync(sent);
      // A change has been made even if New conversation was pressed meanwhile, so the page still reads it (I18).
      const readAgain = reply.changed
        ? client.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== STATUS_KEY[0] })
        : undefined;
      if (started !== conversation.current) return;
      setMessages([...sent.messages, ...reply.messages]);
      setPending(reply.pending);
      chat.reset();
      await readAgain;
    } catch {
      // The mutation keeps the failure, which the sidebar shows with Try again.
    } finally {
      if (started === conversation.current) sending.current = false;
    }
  }

  function ask(question: string) {
    const content = question.trim();
    if (!content || pending) return false;
    void send({ messages: [...messages, { role: "user", content }] });
    return true;
  }

  function decide(confirmed: boolean) {
    if (!pending) return;
    void send({ messages, decision: { tool_call_id: pending.tool_call_id, confirmed } });
  }

  function tryAgain() {
    if (chat.variables) void send(chat.variables);
  }

  function startOver() {
    conversation.current += 1;
    sending.current = false;
    setMessages([]);
    setPending(null);
    chat.reset();
  }

  const sent = chat.isIdle ? undefined : chat.variables;
  const last = sent?.decision ? undefined : sent?.messages.at(-1);
  return {
    messages,
    pending,
    /** The question on its way, or the one that failed, which stays in view (I20). */
    asking: last?.role === "user" ? (last as Question) : undefined,
    working: chat.isPending,
    deciding: chat.isPending && sent?.decision !== undefined,
    failure: chat.isError ? failureOf(chat.error) : undefined,
    ask,
    decide,
    tryAgain,
    startOver,
  };
}

function failureOf(error: Error): Failure {
  const message = error instanceof ApiError ? error.message : "The Copilot couldn't answer that.";
  return { message, startOver: message === TOO_LONG || message === ALREADY_ANSWERED };
}
