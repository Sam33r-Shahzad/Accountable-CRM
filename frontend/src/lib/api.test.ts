// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { request, useSave } from "./api";
import { accessToken, endSession } from "./auth";

vi.mock("./auth", async (original) => ({
  ...(await original<typeof import("./auth")>()),
  accessToken: vi.fn(async () => "the-token"),
  endSession: vi.fn(async () => undefined),
}));

const respond = (status: number, body?: unknown) =>
  vi.fn().mockResolvedValue(new Response(body === undefined ? null : JSON.stringify(body), { status }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

test("sends a body as JSON, and returns what comes back", async () => {
  const fetch = respond(201, { id: 7 });
  vi.stubGlobal("fetch", fetch);
  expect(await request("POST", "deals", { name: "Desks" })).toEqual({ id: 7 });
  expect(fetch).toHaveBeenCalledWith("/api/deals", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer the-token" },
    body: '{"name":"Desks"}',
  });
});

test("sends no body when there's nothing to send, but still says who's signed in", async () => {
  const fetch = respond(200, []);
  vi.stubGlobal("fetch", fetch);
  await request("GET", "deals");
  expect(fetch).toHaveBeenCalledWith("/api/deals", { method: "GET", headers: { Authorization: "Bearer the-token" }, body: undefined });
});

test("signed out, it sends no token, and the server's refusal ends the session", async () => {
  vi.mocked(accessToken).mockResolvedValueOnce(undefined);
  const fetch = respond(401, { detail: "Sign in to continue." });
  vi.stubGlobal("fetch", fetch);
  await expect(request("GET", "deals")).rejects.toThrow("Your session has ended. Sign in again.");
  expect(fetch).toHaveBeenCalledWith("/api/deals", { method: "GET", headers: {}, body: undefined });
  expect(endSession).toHaveBeenCalledOnce();
});

test("a deletion returns nothing", async () => {
  vi.stubGlobal("fetch", respond(204));
  expect(await request("DELETE", "deals/7")).toBeUndefined();
});

test("a refusal throws the server's own words", async () => {
  vi.stubGlobal("fetch", respond(422, { detail: "Name is required." }));
  await expect(request("POST", "deals", {})).rejects.toThrow("Name is required.");
});

test("no connection, or an answer without words, says to check the connection", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
  await expect(request("GET", "deals")).rejects.toThrow("Accountable isn't responding. Check your internet connection");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("Bad gateway", { status: 502 })));
  await expect(request("GET", "deals")).rejects.toThrow("Accountable isn't responding");
});

test("saving runs `before`, then refreshes everything on the screen", async () => {
  vi.stubGlobal("fetch", respond(204));
  const client = new QueryClient();
  const refresh = vi.spyOn(client, "invalidateQueries");
  const before = vi.fn(() => expect(refresh).not.toHaveBeenCalled());
  const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);
  const { result } = renderHook(() => useSave(), { wrapper });

  await result.current("DELETE", "deals/7", undefined, before);
  expect(before).toHaveBeenCalledOnce();
  expect(refresh).toHaveBeenCalledOnce();
});

test("a failed save refreshes nothing", async () => {
  vi.stubGlobal("fetch", respond(422, { detail: "Value isn't valid." }));
  const client = new QueryClient();
  const refresh = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);
  const { result } = renderHook(() => useSave(), { wrapper });

  await expect(result.current("PATCH", "deals/7", { value_cents: -1 })).rejects.toThrow("Value isn't valid.");
  expect(refresh).not.toHaveBeenCalled();
});
