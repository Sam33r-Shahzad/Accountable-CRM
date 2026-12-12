import type { ChipTone } from "../components/Chip";
import { money } from "../lib/money";
import { listed } from "../lib/words";
import type { Accepted, QuoteStatus } from "./queries";

export type ShownStatus = QuoteStatus | "expired";

export const STATUS_ORDER: ShownStatus[] = ["draft", "sent", "expired", "accepted", "declined"];

export const STATUS_NAMES: Record<ShownStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  expired: "Expired",
  accepted: "Accepted",
  declined: "Declined",
};

export const STATUS_TONES: Record<ShownStatus, ChipTone> = {
  draft: "quiet",
  sent: "info",
  expired: "alert",
  accepted: "seaGreen",
  declined: "alert",
};

export function shownStatus(quote: { status: QuoteStatus; valid_until: string }, today: string): ShownStatus {
  return quote.status === "sent" && quote.valid_until < today ? "expired" : quote.status;
}

type Counted = { status: QuoteStatus; valid_until: string; subtotal_cents: number };

export type Figure = { count: number; value_cents: number };

export function figures(rows: Counted[], today: string): Record<ShownStatus | "all", Figure> {
  const empty = (): Figure => ({ count: 0, value_cents: 0 });
  const result = {
    all: empty(),
    draft: empty(),
    sent: empty(),
    expired: empty(),
    accepted: empty(),
    declined: empty(),
  };
  for (const row of rows) {
    for (const figure of [result.all, result[shownStatus(row, today)]]) {
      figure.count += 1;
      figure.value_cents += row.subtotal_cents;
    }
  }
  return result;
}

export function dealValue(subtotalCents: number): number {
  const rounded = subtotalCents + 50;
  return (rounded - (rounded % 100)) / 100;
}

export function acceptChanges(deal: string, subtotalCents: number, declining: string[]): string {
  const declined = declining.length > 0 ? `, and ${listed(declining)} will be marked declined` : "";
  return `${deal} will move to Won with a value of ${money(dealValue(subtotalCents))}${declined}. This can't be undone.`;
}

export function acceptedMessage({ deal, changes }: Accepted): string {
  const parts = ["Quote accepted.", `${deal.name} is now Won at ${money(deal.value)}.`];
  if (changes.close_date) parts.push("Close date set to today.");
  if (changes.new_customer) parts.push(`${changes.new_customer} is now a customer.`);
  return parts.join(" ");
}
