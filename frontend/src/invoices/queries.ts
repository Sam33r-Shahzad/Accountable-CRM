import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";

import type { Stage } from "../crm/queries";
import { api } from "../lib/api";
import type { CentsSum } from "../lib/money";
import { useDeleteRecord, useWrite, type Authorship, type Person } from "../lib/records";
import { useToday } from "../lib/useToday";

export type ShowsAs = "draft" | "issued" | "part_paid" | "overdue" | "paid" | "void";
export type Method = "bank_transfer" | "card" | "check" | "cash" | "other";

type Named = { id: number; name: string };

export type InvoiceRow = {
  id: number;
  number: string | null;
  issue_order: number | null;
  shows_as: ShowsAs;
  deal: Named;
  organization: Named | null;
  bill_to: string | null;
  issue_date: string | null;
  due_date: string | null;
  total_cents: number;
  owed_cents: number;
  quote_id: number | null;
};

export type InvoiceLine = {
  id: number;
  product_id: number;
  name: string;
  description: string | null;
  quantity: number;
  unit_price_cents: number;
  amount_cents: number;
};

export type Payment = {
  id: number;
  paid_on: string;
  amount_cents: number;
  method: Method;
  reference: string | null;
  created_at: string;
  created_by: Person | null;
};

export type QuoteLink = { id: number; number: string; tax_label: string | null; tax_rate: string };

export type InvoiceDetail = InvoiceRow &
  Authorship & {
    status: "draft" | "issued" | "void";
    quote: QuoteLink | null;
    days_late: number | null;
    deal_stage: Stage;
    company: { name: string | null; address: string | null; email: string | null; phone: string | null };
    tax_label: string | null;
    tax_rate: string;
    lines: InvoiceLine[];
    subtotal_cents: number;
    tax_cents: number;
    paid_cents: number;
    payments: Payment[];
    issued_by: Person | null;
    voided_by: Person | null;
    voided_at: string | null;
  };

export type MoneySum = { cents: CentsSum; count: number };
export type LateGroup = "not_due" | "1_30" | "31_60" | "61_90" | "over_90";
export type Money = {
  owed: MoneySum;
  overdue: MoneySum;
  groups: (MoneySum & { key: LateGroup })[];
  payments: (MoneySum & { month: string; label: string })[];
};

export type DraftRequest = {
  bill_to: string | null;
  lines: {
    id?: number;
    product_id: number;
    description: string | null;
    quantity: number;
    unit_price_cents: number;
  }[];
};

export type PaymentRequest = { paid_on: string; amount_cents: number; method: Method; reference: string | null };

export type InvoiceFilter = { deal_id: number } | { organization_id: number } | { quote_id: number } | undefined;

function filterQuery(filter: InvoiceFilter) {
  if (filter === undefined) return "";
  const [[name, value]] = Object.entries(filter);
  return `?${name}=${value}`;
}


function sameKey(one: QueryKey, other: QueryKey) {
  return JSON.stringify(one) === JSON.stringify(other);
}

function useDaily<T>(key: QueryKey, path: string) {
  const today = useToday();
  return useQuery<T, Error, T, QueryKey>({
    queryKey: [...key, today],
    queryFn: () => api<T>(path),
    placeholderData: (previous, previousQuery) =>
      previousQuery !== undefined && sameKey(previousQuery.queryKey.slice(0, -1), key) ? previous : undefined,
  });
}

export function useInvoices(filter?: InvoiceFilter) {
  return useDaily<InvoiceRow[]>(["invoices", "list", filter ?? null], `/invoices${filterQuery(filter)}`);
}

export function useQuoteInvoice(quoteId: number) {
  const { data, error, refetch } = useInvoices({ quote_id: quoteId });
  return { invoice: data === undefined ? undefined : (data[0] ?? null), error, refetch };
}

export function useInvoice(id: number) {
  return useDaily<InvoiceDetail>(["invoices", id], `/invoices/${id}`);
}

export function useMoney() {
  return useDaily<Money>(["invoices", "money"], "/invoices/money");
}

function useInvoiceWrite<Input>(id: number, write: (input: Input) => Promise<InvoiceDetail>) {
  const client = useQueryClient();
  const today = useToday();
  return useWrite(async (input: Input) => {
    const saved = await write(input);
    client.setQueryData(["invoices", id, today], saved);
    return saved;
  });
}

export function useStartInvoice() {
  return useWrite((dealId: number) => api<InvoiceDetail>("/invoices", { method: "POST", body: { deal_id: dealId } }));
}

export function useCreateInvoiceFromQuote() {
  const client = useQueryClient();
  const today = useToday();
  return useWrite(async (quoteId: number) => {
    const made = await api<InvoiceDetail>(`/invoices/from-quote/${quoteId}`, { method: "POST", body: {} });
    client.setQueryData(["invoices", made.id, today], made);
    return made;
  });
}

export function useSaveDraft(id: number) {
  return useInvoiceWrite(id, (draft: DraftRequest) =>
    api<InvoiceDetail>(`/invoices/${id}`, { method: "PATCH", body: draft }),
  );
}

export function useIssue(id: number) {
  return useInvoiceWrite(id, (draft: DraftRequest) =>
    api<InvoiceDetail>(`/invoices/${id}/issue`, { method: "POST", body: draft }),
  );
}

export function useVoid(id: number) {
  return useInvoiceWrite(id, () => api<InvoiceDetail>(`/invoices/${id}/void`, { method: "POST", body: {} }));
}

export function useDeleteDraft(id: number) {
  return useDeleteRecord("invoices", id);
}

export function useRecordPayment(id: number) {
  return useInvoiceWrite(id, (payment: PaymentRequest) =>
    api<InvoiceDetail>(`/invoices/${id}/payments`, { method: "POST", body: payment }),
  );
}

export function useDeletePayment(id: number) {
  return useInvoiceWrite(id, (paymentId: number) =>
    api<InvoiceDetail>(`/invoices/${id}/payments/${paymentId}`, { method: "DELETE" }),
  );
}
