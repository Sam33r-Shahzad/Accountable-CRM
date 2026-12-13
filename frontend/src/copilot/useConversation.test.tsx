import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { queryDefaults } from "../lib/queryDefaults";
import { holdSaves, mockApi } from "../test-utils";
import type { ChatReply } from "./queries";
import { BUSY, CONFIRMED_REPLY, CONFIRM_REPLY, MOVE, READ_REPLY, SET_UP, TOO_LONG, answered } from "./test-copilot";
import { useConversation } from "./useConversation";

type Answer = ChatReply | { status: number; body: unknown };

/** The chat route answering each request in turn, keeping what each was sent. */
function chatAnswers(...answers: Answer[]) {
  const calls = mockApi({
    "GET /copilot": SET_UP,
    "POST /copilot/chat": () => {
      const next = answers.shift();
      if (next === undefined) throw new Error("No more answers in the test");
      return "status" in next ? next : { body: next };
    },
  });
  return () => calls.filter(({ path }) => path === "/copilot/chat").map(({ body }) => body);
}

function start() {
  const client = new QueryClient({ defaultOptions: queryDefaults });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = renderHook(() => useConversation(), { wrapper });
  return { ...hook, client };
}

const QUESTION = { role: "user", content: "When does Northwind close?" } as const;

describe("the conversation", () => {
  it("sends the whole conversation with each question, and adds what the reply added", async () => {
    const sent = chatAnswers(READ_REPLY, { messages: [answered("It's in Proposal.")], pending: null, changed: false });
    const { result } = start();

    act(() => void result.current.ask("  When does Northwind close?  "));
    await waitFor(() => expect(result.current.messages).toHaveLength(4));
    act(() => void result.current.ask("And its stage?"));
    await waitFor(() => expect(result.current.messages).toHaveLength(6));

    expect(sent()).toEqual([
      { messages: [QUESTION], decision: null },
      { messages: [QUESTION, ...READ_REPLY.messages, { role: "user", content: "And its stage?" }], decision: null },
    ]);
    expect(result.current.messages.at(-1)).toEqual(answered("It's in Proposal."));
  });

  it("adds nothing until a reply comes, showing the question on its way", async () => {
    chatAnswers(READ_REPLY);
    const release = holdSaves();
    const { result } = start();

    act(() => void result.current.ask(QUESTION.content));

    await waitFor(() => expect(result.current.working).toBe(true));
    expect(result.current.messages).toEqual([]);
    expect(result.current.asking).toEqual(QUESTION);
    release();
    await waitFor(() => expect(result.current.messages).toHaveLength(4));
    expect(result.current.working).toBe(false);
    expect(result.current.asking).toBeUndefined();
  });

  it("keeps the question after a failure, and Try again sends the very same request", async () => {
    const sent = chatAnswers({ status: 503, body: { detail: BUSY } }, READ_REPLY);
    const { result } = start();

    act(() => void result.current.ask(QUESTION.content));
    await waitFor(() => expect(result.current.failure).toEqual({ message: BUSY, startOver: false }));
    expect(result.current.messages).toEqual([]);
    expect(result.current.asking).toEqual(QUESTION);

    act(() => result.current.tryAgain());
    await waitFor(() => expect(result.current.messages).toHaveLength(4));
    expect(result.current.failure).toBeUndefined();
    expect(sent()[1]).toEqual(sent()[0]);
  });

  it("offers a new conversation, not Try again, when it's too long", async () => {
    chatAnswers({ status: 422, body: { detail: TOO_LONG } });
    const { result } = start();
    act(() => void result.current.ask(QUESTION.content));
    await waitFor(() => expect(result.current.failure).toEqual({ message: TOO_LONG, startOver: true }));
  });

  it("holds a change's card and sends nothing more until it's answered", async () => {
    const sent = chatAnswers(CONFIRM_REPLY);
    const { result } = start();
    act(() => void result.current.ask("Move it to Negotiation."));
    await waitFor(() => expect(result.current.pending).toEqual(CONFIRM_REPLY.pending));

    act(() => expect(result.current.ask("Anything else?")).toBe(false));

    expect(sent()).toHaveLength(1);
  });

  it("sends Confirm once, however often it's pressed, then reads everything again", async () => {
    const sent = chatAnswers(CONFIRM_REPLY, CONFIRMED_REPLY);
    const { result, client } = start();
    act(() => void result.current.ask("Move it to Negotiation."));
    await waitFor(() => expect(result.current.pending).not.toBeNull());
    const readAgain = vi.spyOn(client, "invalidateQueries");

    act(() => {
      result.current.decide(true);
      result.current.decide(true);
    });

    await waitFor(() => expect(result.current.pending).toBeNull());
    expect(sent()).toHaveLength(2);
    expect(sent()[1]).toEqual({
      messages: [{ role: "user", content: "Move it to Negotiation." }, ...CONFIRM_REPLY.messages],
      decision: { tool_call_id: MOVE.id, confirmed: true },
    });
    expect(readAgain).toHaveBeenCalledOnce();
    expect(result.current.messages.at(-1)).toEqual(answered("Moved it to Negotiation."));
  });

  it("reads nothing again after a reply that changed nothing", async () => {
    chatAnswers(READ_REPLY);
    const { result, client } = start();
    const readAgain = vi.spyOn(client, "invalidateQueries");
    act(() => void result.current.ask(QUESTION.content));
    await waitFor(() => expect(result.current.messages).toHaveLength(4));
    expect(readAgain).not.toHaveBeenCalled();
  });

  it("New conversation clears it, cancels a waiting card, and sends nothing", async () => {
    const sent = chatAnswers(CONFIRM_REPLY);
    const { result } = start();
    act(() => void result.current.ask("Move it to Negotiation."));
    await waitFor(() => expect(result.current.pending).not.toBeNull());

    act(() => result.current.startOver());

    expect(result.current.messages).toEqual([]);
    expect(result.current.pending).toBeNull();
    expect(sent()).toHaveLength(1);
  });

  it("drops a reply that comes after New conversation", async () => {
    chatAnswers(READ_REPLY, READ_REPLY);
    const release = holdSaves();
    const { result } = start();
    act(() => void result.current.ask(QUESTION.content));
    await waitFor(() => expect(result.current.working).toBe(true));

    act(() => result.current.startOver());
    release();

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(result.current.messages).toEqual([]);
    act(() => void result.current.ask("Something new"));
    await waitFor(() => expect(result.current.messages).toHaveLength(4));
    expect(result.current.messages[0]).toEqual({ role: "user", content: "Something new" });
  });

  it("still reads everything again when a confirmed change's reply comes after New conversation", async () => {
    chatAnswers(CONFIRM_REPLY, CONFIRMED_REPLY);
    const { result, client } = start();
    act(() => void result.current.ask("Move it to Negotiation."));
    await waitFor(() => expect(result.current.pending).not.toBeNull());
    const readAgain = vi.spyOn(client, "invalidateQueries");
    const release = holdSaves();
    act(() => result.current.decide(true));
    await waitFor(() => expect(result.current.working).toBe(true));

    act(() => result.current.startOver());
    release();

    await waitFor(() => expect(readAgain).toHaveBeenCalledOnce());
    expect(result.current.messages).toEqual([]);
  });
});
