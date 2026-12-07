import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { request } from "@/lib/api";

export type Found = { id: number; name: string; organization_name?: string | null };
export type SearchResults = { organizations: Found[]; contacts: Found[]; deals: Found[] };

/** How long typing has to stop before searching, so each key doesn't send a request. */
export const WAIT = 150;

/** The groups the dropdown shows, in order, and where each record opens. */
export const KINDS = [
  { kind: "organizations", heading: "Organizations", path: "/organizations" },
  { kind: "contacts", heading: "Contacts", path: "/contacts" },
  { kind: "deals", heading: "Deals", path: "/deals" },
] as const;

/** The value, once it has stopped changing for `wait` milliseconds. */
export function useSettled<T>(value: T, wait = WAIT): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait);
    return () => clearTimeout(timer);
  }, [value, wait]);
  return settled;
}

export const searchPath = (text: string) => `search?q=${encodeURIComponent(text.trim())}`;

export const foundNothing = (results: SearchResults) => KINDS.every(({ kind }) => !results[kind].length);

/** Searches every kind of record by part of a name, once typing stops. Nothing is searched for empty text. */
export function useSearch(text: string) {
  const settled = useSettled(text.trim());
  const query = useQuery({
    queryKey: ["search", settled],
    queryFn: () => request<SearchResults>("GET", searchPath(settled)),
    enabled: settled !== "",
  });
  // Still typing, or waiting for the answer for what was typed.
  const searching = text.trim() !== settled || query.isFetching;
  return { results: query.data, searching, error: query.error };
}
