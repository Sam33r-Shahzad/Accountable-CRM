import { endOfMonth, format, parseISO } from "date-fns";
import { vi } from "vitest";

import type { Category } from "../../components/charts/categories";
import type {
  CategoryAmount,
  Change,
  ChartMonth,
  EntryReply,
  Figures,
  FigureEntriesReply,
  PeriodFigures,
  ProfitAndLossReply,
  ShownPeriod,
} from "./queries";

export const TODAY = parseISO("2026-11-05T12:00");

export const WIDTH = 1252;
export const HEIGHT = 300;

class SizedObserver implements ResizeObserver {
  constructor(private report: ResizeObserverCallback) {}
  observe(target: Element) {
    const contentRect = new DOMRectReadOnly(0, 0, WIDTH, HEIGHT);
    this.report([{ target, contentRect, borderBoxSize: [], contentBoxSize: [], devicePixelContentBoxSize: [] }], this);
  }
  unobserve() {}
  disconnect() {}
}

export function sizeTheChart() {
  vi.stubGlobal("ResizeObserver", SizedObserver);
}

const CATEGORY_NAMES: [Category, string][] = [
  ["software", "Software"],
  ["contractors", "Contractors"],
  ["travel", "Travel"],
  ["office", "Office"],
  ["marketing", "Marketing"],
  ["other", "Other"],
];

export const CHANGE_NONE: Change = { kind: "none", value: null };

export function figuresOf(revenue: number, spent: Partial<Record<Category, number>> = {}): Figures {
  const categories: CategoryAmount[] = CATEGORY_NAMES.map(([category, name]) => ({
    category,
    name,
    cents: String(spent[category] ?? 0),
  }));
  const expenses = categories.reduce((sum, each) => sum + Number(each.cents), 0);
  const profit = revenue - expenses;
  return {
    revenue_cents: String(revenue),
    categories,
    expenses_cents: String(expenses),
    profit_cents: String(profit),
    margin_tenths: revenue > 0 ? Math.round((profit * 1000) / revenue) : null,
  };
}

const LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const KEYS = Array.from({ length: 12 }, (_, index) => {
  const counted = 2025 * 12 + 11 + index;
  return `${Math.floor(counted / 12)}-${String((counted % 12) + 1).padStart(2, "0")}`;
});

function monthName(key: string) {
  return LABELS[Number(key.slice(5)) - 1];
}

function lastDay(key: string) {
  return format(endOfMonth(parseISO(`${key}-01`)), "yyyy-MM-dd");
}

export function chartMonths(changes: Record<string, Figures> = {}): ChartMonth[] {
  return KEYS.map((key, index) => ({
    month: key,
    label: monthName(key),
    year: Number(key.slice(0, 4)),
    first: `${key}-01`,
    last: lastDay(key),
    ...(changes[key] ??
      figuresOf(400_000 + index * 50_000, {
        software: 120_000,
        travel: 30_000,
        ...(key === "2026-10" ? { office: 4_900 } : {}),
      })),
  }));
}

const NOV = "2026-11";

function justFigures(month: Figures): Figures {
  return {
    revenue_cents: month.revenue_cents,
    categories: month.categories,
    expenses_cents: month.expenses_cents,
    profit_cents: month.profit_cents,
    margin_tenths: month.margin_tenths,
  };
}

export function pageReply(
  changes: Partial<Omit<ProfitAndLossReply, "period">> & { period?: Partial<ShownPeriod> } = {},
) {
  const { period, ...rest } = changes;
  const months = rest.months ?? chartMonths();
  const now = months[months.length - 1];
  const before = months[months.length - 2];
  const shown: ShownPeriod = {
    kind: "month",
    label: "November 2026",
    first: `${NOV}-01`,
    last: `${NOV}-30`,
    ...justFigures(now),
    current: true,
    back_on: "2026-10-01",
    forward_on: null,
    changes: {
      revenue: { kind: "percent", value: 12 },
      categories: [
        { kind: "percent", value: -8 },
        CHANGE_NONE,
        { kind: "percent", value: 0 },
        { kind: "new", value: null },
        CHANGE_NONE,
        CHANGE_NONE,
      ],
      expenses: { kind: "percent", value: 4 },
      profit: { kind: "percent", value: 19 },
      margin: { kind: "points", value: 21 },
    },
    ...period,
  };
  const previous: PeriodFigures = {
    kind: "month",
    label: "October 2026",
    first: "2026-10-01",
    last: "2026-10-31",
    ...justFigures(before),
  };
  const reply: ProfitAndLossReply = { today: "2026-11-05", months, period: shown, previous, ...rest };
  return reply;
}

export function entry(id: number, changes: Partial<EntryReply> = {}): EntryReply {
  return {
    id,
    entry_date: "2026-11-02",
    kind: "invoice",
    source_id: id,
    event: "invoice_issued",
    link: `/invoices/${id}`,
    reverses_id: null,
    label: `INV-00${id}`,
    amount: "100000",
    ...changes,
  };
}

export function entriesReply(
  figure: string,
  entries: EntryReply[],
  more: Partial<FigureEntriesReply> = {},
): FigureEntriesReply {
  const total = entries.reduce((sum, each) => sum + BigInt(each.amount), 0n);
  return { figure, count: entries.length, total: String(total), entries, ...more };
}
