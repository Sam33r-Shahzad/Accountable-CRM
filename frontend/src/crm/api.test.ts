// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { useContact, useContacts, useDashboard, useDeal, useDeals, useOrganization, useOrganizations } from "./api";

afterEach(() => vi.unstubAllGlobals());

/** Loads one of the CRM's queries, and returns the address it asked for and what it got. */
async function load(useQuery: () => { data?: unknown; isSuccess: boolean }) {
  const fetch = vi.fn().mockResolvedValue(new Response('{"loaded":true}', { status: 200 }));
  vi.stubGlobal("fetch", fetch);
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);
  const { result } = renderHook(useQuery, { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  return { address: fetch.mock.calls[0][0], data: result.current.data };
}

test.each([
  ["organizations", useOrganizations, "/api/organizations"],
  ["contacts", useContacts, "/api/contacts"],
  ["deals", useDeals, "/api/deals"],
  ["an organization", () => useOrganization("3"), "/api/organizations/3"],
  ["a contact", () => useContact("4"), "/api/contacts/4"],
  ["a deal", () => useDeal("5"), "/api/deals/5"],
  ["the dashboard", useDashboard, "/api/dashboard"],
])("loads %s from the API", async (_what, useQuery, address) => {
  expect(await load(useQuery)).toEqual({ address, data: { loaded: true } });
});
