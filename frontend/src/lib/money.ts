const exact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", trailingZeroDisplay: "stripIfInteger" });
const whole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** One deal's value, such as $12,500. Cents show only when there are some. */
export const money = (cents: number) => exact.format(cents / 100);

/** A total, in whole dollars. */
export const total = (cents: number) => whole.format(cents / 100);

/** Reads what someone typed, such as "$12,500.50", as cents. */
export function parseMoney(text: string): number | undefined {
  const match = text.replace(/[$,\s]/g, "").match(/^(\d+)(?:\.(\d{0,2}))?$/);
  return match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : undefined;
}

/** A value as it appears in a form, such as 12500.50. */
export const moneyInput = (cents: number) => (cents / 100).toFixed(cents % 100 ? 2 : 0);

export const plural = (count: number, noun: string) =>
  `${count.toLocaleString("en-US")} ${count === 1 ? noun : noun.replace(/y$/, "ie") + "s"}`;
