import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { api } from "../lib/api";
import type { CentsSum } from "../lib/money";
import { useNotify } from "../lib/notify";
import { useWrite, type Authorship } from "../lib/records";
import { useToday } from "../lib/useToday";

import type { Category } from "../components/charts/categories";

export type { Category };

export type Bill = {
  id: number;
  organization: { id: number; name: string };
  bill_number: string;
  bill_date: string;
  due_date: string;
  amount_cents: number;
  tax_cents: number;
  total_cents: number;
  category: Category;
  notes: string | null;
  paid_on: string | null;
};
export type BillRow = Bill;
export type BillDetail = Bill & Authorship;

export type BillValues = {
  organization_id: number;
  bill_number: string;
  bill_date: string;
  due_date: string;
  amount_cents: number;
  tax_cents: number;
  category: Category;
  notes: string | null;
  paid_on: string | null;
};

export type Figure = { total_cents: CentsSum; count: number };
export type DueBill = {
  id: number;
  supplier: string;
  bill_number: string;
  due_date: string;
  category: Category;
  total_cents: number;
};
export type SpendingMonth = {
  month: string;
  label: string;
  total_cents: CentsSum;
  categories: Record<Category, CentsSum>;
};

export type MoneyFigures = {
  today: string;
  owed: Figure;
  overdue: Figure;
  due: Figure & { bills: DueBill[] };
  months: SpendingMonth[];
};

export const UNPAID_MESSAGE_MS = 10_000;

export function useBills() {
  return useQuery({ queryKey: ["bills"], queryFn: () => api<BillRow[]>("/bills") });
}

export function useOrganizationBills(organizationId: number) {
  return useQuery({
    queryKey: ["bills", "organization", organizationId],
    queryFn: () => api<BillRow[]>(`/bills?organization_id=${organizationId}`),
  });
}

export function useBill(id: number) {
  return useQuery({ queryKey: ["bills", id], queryFn: () => api<BillDetail>(`/bills/${id}`) });
}

export function useSaveBill(id?: number) {
  return useWrite((values: BillValues) =>
    id === undefined
      ? api<BillDetail>("/bills", { method: "POST", body: values })
      : api<BillDetail>(`/bills/${id}`, { method: "PATCH", body: values }),
  );
}

export function useMoney() {
  const money = useQuery({ queryKey: ["bills", "dashboard"], queryFn: () => api<MoneyFigures>("/bills/dashboard") });

  const today = useToday();
  const figuresFor = money.data?.today;
  const { refetch } = money;
  useEffect(() => {
    if (figuresFor !== undefined && figuresFor < today) void refetch();
  }, [figuresFor, today, refetch]);

  return money;
}

type PaidChange = { id: number; paid_on: string | null };

export function usePaid() {
  const save = useWrite(({ id, paid_on }: PaidChange) =>
    api<BillDetail>(`/bills/${id}`, { method: "PATCH", body: { paid_on } }),
  );
  const asked = useRef(new Set<number>());
  const notify = useNotify();

  async function once(id: number, change: () => Promise<void>) {
    if (asked.current.has(id)) return;
    asked.current.add(id);
    try {
      await change();
    } finally {
      asked.current.delete(id);
    }
  }

  function markPaid(id: number, paidOn: string) {
    return once(id, async () => {
      await save.mutateAsync({ id, paid_on: paidOn });
      notify.success("Bill marked paid.");
    });
  }

  function putBack(id: number, paidOn: string) {
    markPaid(id, paidOn).catch((error: unknown) => notify.error(messageOf(error)));
  }

  function markUnpaid(id: number, paidOn: string) {
    return once(id, async () => {
      try {
        await save.mutateAsync({ id, paid_on: null });
        notify.success("Bill marked unpaid.", {
          duration: UNPAID_MESSAGE_MS,
          action: { label: "Undo", onClick: () => putBack(id, paidOn) },
        });
      } catch (error) {
        notify.error(messageOf(error));
      }
    });
  }

  return { markPaid, markUnpaid, pending: save.isPending };
}

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}
