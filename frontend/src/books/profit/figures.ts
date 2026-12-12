import { price } from "../../lib/money";
import type { Change } from "./queries";

export const DASH = "–";

export function sum(cents: string): string {
  return price(BigInt(cents));
}

export function margin(tenths: number | null): string {
  if (tenths === null) return DASH;
  return `${tenths < 0 ? "-" : ""}${Math.trunc(Math.abs(tenths) / 10)}.${Math.abs(tenths) % 10}%`;
}

function signed(value: number, text: string): string {
  return value > 0 ? `+${text}` : value < 0 ? `-${text}` : text;
}

export function change(found: Change): string {
  if (found.kind === "new") return "New";
  if (found.kind === "none" || found.value === null) return DASH;
  const size = Math.abs(found.value);
  if (found.kind === "percent") return signed(found.value, `${size}%`);
  return signed(found.value, `${Math.trunc(size / 10)}.${size % 10} pts`);
}
