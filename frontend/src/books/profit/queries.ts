import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";

import type { Category } from "../../components/charts/categories";
import { api } from "../../lib/api";
import type { CentsSum } from "../../lib/money";
import { useToday } from "../../lib/useToday";

export type PeriodKind = "month" | "quarter" | "year";

export type Change = { kind: "percent" | "points" | "new" | "none"; value: number | null };

export type CategoryAmount = { category: Category; name: string; cents: CentsSum };

export type Figures = {
  revenue_cents: CentsSum;
  categories: CategoryAmount[];
  expenses_cents: CentsSum;
  profit_cents: CentsSum;
  margin_tenths: number | null;
};

export type ChartMonth = Figures & { month: string; label: string; year: number; first: string; last: string };

export type PeriodFigures = Figures & { kind: PeriodKind; label: string; first: string; last: string };

export type ShownPeriod = PeriodFigures & {
  current: boolean;
  back_on: string | null;
  forward_on: string | null;
  changes: {
    revenue: Change;
    categories: Change[];
    expenses: Change;
    profit: Change;
    margin: Change;
  };
};

export type ProfitAndLossReply = {
  today: string;
  months: ChartMonth[];
  period: ShownPeriod;
  previous: PeriodFigures | null;
};

export function useProfitAndLoss(kind: PeriodKind, on: string | null) {
  const today = useToday();
  return useQuery({
    queryKey: ["profit-and-loss", kind, on, today],
    queryFn: () =>
      api<ProfitAndLossReply>(
        `/books/profit-and-loss?period=${kind}${on === null ? "" : `&on=${encodeURIComponent(on)}`}`,
      ),
    placeholderData: keepPreviousData,
  });
}

export type Figure = string;

export type EntryReply = {
  id: number;
  entry_date: string;
  kind: string;
  source_id: number;
  event: string;
  link: string;
  reverses_id: number | null;
  label: string | null;
  amount: CentsSum;
};

export type FigureEntriesReply = {
  figure: Figure;
  count: number;
  total: CentsSum;
  entries: EntryReply[];
};

export const PAGE_SIZE = 100;

export function useFigureEntries(figure: Figure, from: string, to: string) {
  const today = useToday();
  return useInfiniteQuery({
    queryKey: ["profit-and-loss", "entries", figure, from, to, today],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      api<FigureEntriesReply>(
        `/books/profit-and-loss/entries?figure=${encodeURIComponent(figure)}&from=${from}&to=${to}&limit=${PAGE_SIZE}&offset=${pageParam}`,
      ),
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((count, page) => count + page.entries.length, 0);
      return loaded < last.count ? loaded : undefined;
    },
  });
}

export type Target = {
  figure: Figure;
  name: string;
  periodLabel: string;
  from: string;
  to: string;
};
