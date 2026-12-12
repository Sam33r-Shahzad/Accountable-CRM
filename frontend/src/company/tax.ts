import { MAX_CENTS } from "../lib/money";


export const MAX_QUANTITY = 1_000_000;
export const QUANTITY_MESSAGE = "Enter a whole number from 1 to 1,000,000";

export const MAX_SUBTOTAL_CENTS = MAX_CENTS;
export const SUBTOTAL_MESSAGE = "Keep the subtotal to $1 trillion or less";
export const MAX_TOTAL_CENTS = 2 * MAX_SUBTOTAL_CENTS;

const PER_PERCENT = 1000;
const ALL = 100n * BigInt(PER_PERCENT);

export type Line = { quantity: number; unit_price_cents: number };
export type Totals = { subtotal_cents: number; tax_cents: number; total_cents: number };

export function rateThousandths(rate: string): number {
  const [whole, places = ""] = rate.split(".");
  return Number(whole || "0") * PER_PERCENT + Number(places.padEnd(3, "0"));
}

export function lineAmount({ quantity, unit_price_cents }: Line): number {
  return quantity * unit_price_cents;
}

export function taxOn(subtotalCents: number, rate: number): number {
  return Number((BigInt(subtotalCents) * BigInt(rate) + ALL / 2n) / ALL);
}

export function totals(lines: Line[], rate: string): Totals {
  const subtotal = lines.reduce((sum, line) => sum + lineAmount(line), 0);
  const tax = taxOn(subtotal, rateThousandths(rate));
  return { subtotal_cents: subtotal, tax_cents: tax, total_cents: subtotal + tax };
}

const QUANTITY = /^(\d{1,3}(?:,\d{3})+|\d+)$/;

export function parseQuantity(text: string): number | null {
  const match = QUANTITY.exec(text.trim());
  if (!match) return null;
  const quantity = Number(match[1].replaceAll(",", ""));
  return quantity >= 1 && quantity <= MAX_QUANTITY ? quantity : null;
}
