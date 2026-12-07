// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { foundNothing, searchPath, useSearch, useSettled } from "./search";

vi.mock("@/lib/auth", () => ({ accessToken: async () => "the-token", endSession: async () => undefined, SESSION_ENDED: "" }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("a value settles only once it stops changing", () => {
  vi.useFakeTimers();
  const { result, rerender } = renderHook(({ value }) => useSettled(value, 150), { initialProps: { value: "a" } });
  rerender({ value: "ac" });
  act(() => vi.advanceTimersByTime(100));
  rerender({ value: "acm" });
  act(() => vi.advanceTimersByTime(100));
  expect(result.current).toBe("a");
  act(() => vi.advanceTimersByTime(50));
  expect(result.current).toBe("acm");
});

test("the search address trims and escapes what was typed", () => {
  expect(searchPath("  Acme & Sons ")).toBe("search?q=Acme%20%26%20Sons");
});

test("nothing found means every group is empty", () => {
  expect(foundNothing({ organizations: [], contacts: [], deals: [] })).toBe(true);
  expect(foundNothing({ organizations: [], contacts: [{ id: 1, name: "Ana" }], deals: [] })).toBe(false);
});

const wrapper = ({ children }: { children: ReactNode }) =>
  createElement(QueryClientProvider, { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }, children);

test("searches once typing stops, and not for empty text", async () => {
  const results = { organizations: [{ id: 1, name: "Acme" }], contacts: [], deals: [] };
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(results), { status: 200 }));
  vi.stubGlobal("fetch", fetch);

  const { result, rerender } = renderHook(({ text }) => useSearch(text), { wrapper, initialProps: { text: " " } });
  expect(result.current.searching).toBe(false);
  rerender({ text: "ac" });
  expect(result.current.searching).toBe(true);
  rerender({ text: "acm" });
  await waitFor(() => expect(result.current.results).toEqual(results));
  expect(result.current.searching).toBe(false);
  expect(fetch).toHaveBeenCalledOnce();
  expect(fetch.mock.calls[0][0]).toBe("/api/search?q=acm");
});
