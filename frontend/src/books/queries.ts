import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { api } from "../lib/api";
import type { CentsSum } from "../lib/money";
import type { Person } from "../lib/records";
import { useToday } from "../lib/useToday";

export const PAGE = 100;

export const ACCOUNTS = [
  { key: "cash", name: "Cash", type: "Asset" },
  { key: "receivable", name: "Receivable", type: "Asset" },
  { key: "payable", name: "Payable", type: "Liability" },
  { key: "tax_payable", name: "Tax payable", type: "Liability" },
  { key: "owners_equity", name: "Owner's equity", type: "Equity" },
  { key: "revenue", name: "Revenue", type: "Revenue" },
  { key: "expense_software", name: "Software", type: "Expense" },
  { key: "expense_contractors", name: "Contractors", type: "Expense" },
  { key: "expense_travel", name: "Travel", type: "Expense" },
  { key: "expense_office", name: "Office", type: "Expense" },
  { key: "expense_marketing", name: "Marketing", type: "Expense" },
  { key: "expense_other", name: "Other", type: "Expense" },
] as const;

export function findAccount(key: string) {
  return ACCOUNTS.find((account) => account.key === key);
}

export function accountName(key: string): string {
  return findAccount(key)?.name ?? key;
}

export type EntryLine = { account: string; debit_cents: number; credit_cents: number };

export type Entry = {
  id: number;
  entry_date: string;
  kind: string;
  source_id: number;
  event: string;
  link: string;
  description: string;
  document: string | null;
  reverses_id: number | null;
  reversed_by_id: number | null;
  created_by: Person | null;
  created_at: string;
  lines: EntryLine[];
};

export type EntriesReply = { total: number; entries: Entry[] };

export type EntryFilters = { q: string; account: string; from: string; to: string };
export const NO_FILTERS: EntryFilters = { q: "", account: "", from: "", to: "" };

export function anyFilter(filters: EntryFilters): boolean {
  return Object.values(filters).some((value) => value !== "");
}

function filterQuery(filters: EntryFilters): URLSearchParams {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.account) query.set("account", filters.account);
  if (filters.from) query.set("from", filters.from);
  if (filters.to) query.set("to", filters.to);
  return query;
}

function nextOffset<T extends { total: number }>(_last: T, pages: T[], read: (page: T) => number) {
  const loaded = pages.reduce((count, page) => count + read(page), 0);
  return loaded < pages[0].total ? loaded : undefined;
}

export function useEntries(filters: EntryFilters) {
  const today = useToday();
  return useInfiniteQuery({
    queryKey: ["books", "entries", today, filters],
    queryFn: ({ pageParam }) => {
      const query = filterQuery(filters);
      query.set("limit", String(PAGE));
      query.set("offset", String(pageParam));
      return api<EntriesReply>(`/books/entries?${query}`);
    },
    initialPageParam: 0,
    getNextPageParam: (last, pages) => nextOffset(last, pages, (page) => page.entries.length),
    placeholderData: keepPreviousData,
  });
}

export function useEntryCount() {
  const today = useToday();
  return useQuery({
    queryKey: ["books", "entry-count", today],
    queryFn: () => api<EntriesReply>("/books/entries?limit=1"),
    select: (reply) => reply.total,
  });
}

export type RecordKind = "invoice" | "payment" | "bill";

export function useRecordEntries(kind: RecordKind, id: number, enabled = true) {
  const today = useToday();
  return useQuery({
    queryKey: ["books", "record", kind, id, today],
    queryFn: () => api<EntriesReply>(`/books/entries?kind=${kind}&source_id=${id}&limit=500`),
    select: (reply) => reply.entries,
    enabled,
  });
}

export type LedgerLineReply = {
  id: number;
  entry_id: number;
  entry_date: string;
  kind: string;
  event: string;
  description: string;
  document: string | null;
  link: string;
  is_reversal: boolean;
  is_reversed: boolean;
  debit_cents: number;
  credit_cents: number;
  balance_cents: CentsSum;
};

export type LedgerReply = {
  key: string;
  name: string;
  type: string;
  balance_cents: CentsSum;
  total: number;
  last_entry_date: string | null;
  lines: LedgerLineReply[];
};

export function useLedger(key: string) {
  const today = useToday();
  return useInfiniteQuery({
    queryKey: ["books", "ledger", today, key],
    queryFn: ({ pageParam }) => api<LedgerReply>(`/books/accounts/${key}/ledger?limit=${PAGE}&offset=${pageParam}`),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => nextOffset(last, pages, (page) => page.lines.length),
  });
}

type MonthsReply = {
  months: {
    month: string;
    label: string;
    year: number;
    accounts: { key: string; balance_cents: CentsSum }[];
  }[];
};

export type AccountMonth = { month: string; label: string; balance: bigint };

export function useAccountMonths(key: string) {
  const today = useToday();
  return useQuery({
    queryKey: ["books", "months", today],
    queryFn: () => api<MonthsReply>("/books/months"),
    select: (reply): AccountMonth[] =>
      reply.months.map((month) => ({
        month: month.month,
        label: month.label,
        balance: BigInt(month.accounts.find((account) => account.key === key)?.balance_cents ?? "0"),
      })),
  });
}

export type BalancesReply = {
  on: string;
  accounts: { key: string; name: string; type: string; balance_cents: CentsSum }[];
};

export type EntryReply = Entry;

const FRESH_MS = 60_000;

export function balancesQuery(day: string) {
  return {
    queryKey: ["books", "balances", day],
    queryFn: () => api<BalancesReply>(`/books/balances?on=${day}`),
    staleTime: FRESH_MS,
  };
}

export function useBalances(day: string) {
  return useQuery({ ...balancesQuery(day), placeholderData: keepPreviousData });
}

export function useEntriesUpTo(accounts: readonly string[], day: string) {
  return useInfiniteQuery({
    queryKey: ["books", "entries", "up-to", accounts, day],
    queryFn: ({ pageParam }) => {
      const wanted = accounts.map((key) => `account=${encodeURIComponent(key)}`).join("&");
      return api<EntriesReply>(`/books/entries?${wanted}&to=${day}&limit=${PAGE}&offset=${pageParam}`);
    },
    initialPageParam: 0,
    getNextPageParam: (last, all) => {
      const read = all.reduce((sum, page) => sum + page.entries.length, 0);
      return read < last.total && last.entries.length > 0 ? read : undefined;
    },
  });
}
