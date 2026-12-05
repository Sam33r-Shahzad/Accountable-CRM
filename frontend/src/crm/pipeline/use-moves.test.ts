// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { toast } from "sonner";
import { afterEach, expect, test, vi } from "vitest";
import type { Deal, Stage } from "@/crm/api";
import { useMoves } from "./use-moves";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const deal = (id: number, stage: Stage, position: number) =>
  ({ id, name: `Deal ${id}`, stage, position, value_cents: 100, probability: 10, close_date: "2099-01-31" }) as Deal;

const saved = [deal(1, "New", 0), deal(2, "New", 1), deal(3, "Proposal", 0)];
const stageOf = (deals: Deal[], id: number) => deals.find((deal) => deal.id === id)?.stage;

/** A reply from the server that arrives only when the test says so. */
function later() {
  let reply!: (response: Response) => void;
  const response = new Promise<Response>((resolve) => (reply = resolve));
  return { response, reply: (body: unknown, status = 200) => reply(new Response(JSON.stringify(body), { status })) };
}

function renderBoard() {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);
  return { client, ...renderHook(() => useMoves(saved), { wrapper }) };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(toast.error).mockClear();
});

test("a move shows at once, and the board takes the server's order once it's saved", async () => {
  const first = later();
  vi.stubGlobal("fetch", vi.fn().mockReturnValue(first.response));
  const { client, result } = renderBoard();

  act(() => result.current.move(saved[0], "Proposal", 0));
  expect(stageOf(result.current.deals, 1)).toBe("Proposal");

  const fromServer = [deal(1, "Proposal", 0), deal(2, "New", 0), deal(3, "Proposal", 1)];
  await act(async () => first.reply(fromServer));
  await waitFor(() => expect(result.current.deals).toBe(saved));
  expect(client.getQueryData(["deals"])).toEqual(fromServer);
});

test("moves are saved one at a time, in the order they were made", async () => {
  const [first, second] = [later(), later()];
  const fetch = vi.fn().mockReturnValueOnce(first.response).mockReturnValueOnce(second.response);
  vi.stubGlobal("fetch", fetch);
  const { result } = renderBoard();

  act(() => result.current.move(saved[0], "Proposal", 0));
  act(() => result.current.move(saved[1], "Won", 0));
  expect(stageOf(result.current.deals, 2)).toBe("Won");
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  expect(fetch.mock.calls[0][0]).toBe("/api/deals/1/move");

  await act(async () => first.reply(saved));
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  expect(fetch.mock.calls[1][0]).toBe("/api/deals/2/move");
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ stage: "Won", place: 0 });
  // The board doesn't jump back to the server's version between the two moves.
  expect(stageOf(result.current.deals, 2)).toBe("Won");

  await act(async () => second.reply(saved));
  await waitFor(() => expect(result.current.deals).toBe(saved));
});

test("a card goes back, and a message says so, if saving fails", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('{"detail":"The server stopped."}', { status: 500 })));
  const { result } = renderBoard();

  act(() => result.current.move(saved[2], "Won", 0));
  await waitFor(() => expect(result.current.deals).toBe(saved));
  expect(toast.error).toHaveBeenCalledWith("Deal 3 couldn't be moved, so it's back where it was. The server stopped.");
});

test("after the last move, everything else on the screen is refreshed, but not the deals list it just set", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(saved), { status: 200 })));
  const { client, result } = renderBoard();
  const keys = [["deals"], ["deals", "1"], ["dashboard"]];
  for (const key of keys) client.setQueryData(key, []);
  const stale = () => keys.filter((key) => client.getQueryState(key)?.isInvalidated);

  act(() => result.current.move(saved[0], "Qualified", 0));
  await waitFor(() => expect(stale()).toEqual([["deals", "1"], ["dashboard"]]));
  expect(client.getQueryData(["deals"])).toEqual(saved);
});
