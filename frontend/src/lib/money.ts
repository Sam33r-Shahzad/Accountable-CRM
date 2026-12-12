export function money(value: number): string {
  return `$${value.toLocaleString("en-US")}`;
}

export function shortMoney(value: number): string {
  if (value < 0) return `-${shortMoney(-value)}`;
  if (value >= 1_000_000) return `$${+(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1000) return `$${+(value / 1000).toFixed(1)}k`;
  return `$${value}`;
}

export type CentsSum = string;

export const MAX_CENTS = 100_000_000_000_000;

function dollarsAndCents(cents: number | bigint) {
  if (typeof cents === "bigint") {
    const rest = cents % 100n;
    return { dollars: (cents - rest) / 100n, cents: String(rest).padStart(2, "0") };
  }
  const rest = cents % 100;
  return { dollars: (cents - rest) / 100, cents: String(rest).padStart(2, "0") };
}

function sizeAndSign(cents: number | bigint): { size: number | bigint; sign: string } {
  if (typeof cents === "bigint") return cents < 0n ? { size: -cents, sign: "-" } : { size: cents, sign: "" };
  return cents < 0 ? { size: -cents, sign: "-" } : { size: cents, sign: "" };
}

export function price(cents: number | bigint): string {
  const { size, sign } = sizeAndSign(cents);
  const parts = dollarsAndCents(size);
  return `${sign}$${parts.dollars.toLocaleString("en-US")}.${parts.cents}`;
}

export function priceText(cents: number): string {
  const { size, sign } = sizeAndSign(cents);
  const parts = dollarsAndCents(size);
  return `${sign}${parts.dollars}.${parts.cents}`;
}

const PRICE = /^\$?(\d{1,3}(?:,\d{3})+|\d+)?(?:\.(\d{1,2}))?$/;

export function parsePrice(text: string, most = MAX_CENTS): number | null {
  const match = PRICE.exec(text.trim());
  if (!match || (match[1] === undefined && match[2] === undefined)) return null;
  const dollars = Number((match[1] ?? "0").replaceAll(",", ""));
  const cents = Number((match[2] ?? "0").padEnd(2, "0"));
  const total = dollars * 100 + cents;
  return total <= most ? total : null;
}

export function parseSignedPrice(text: string, most = MAX_CENTS): number | null {
  const typed = text.trim();
  const below = typed.startsWith("-");
  const rest = below ? typed.slice(1) : typed;
  if (rest !== rest.trimStart()) return null;
  const cents = parsePrice(rest, most);
  return cents !== null && below && cents > 0 ? -cents : cents;
}
