export type LatePart = "not_due" | "1_30" | "31_60" | "61_90" | "over_90";

export const LATE_PARTS: { key: LatePart; label: string; color: string }[] = [
  { key: "not_due", label: "Not yet due", color: "var(--color-cerulean)" },
  { key: "1_30", label: "1 to 30 days", color: "var(--color-marigold)" },
  { key: "31_60", label: "31 to 60 days", color: "var(--color-coral)" },
  { key: "61_90", label: "61 to 90 days", color: "var(--color-raspberry)" },
  { key: "over_90", label: "Over 90 days", color: "var(--color-deep-raspberry)" },
];

export function latePart(key: LatePart) {
  return LATE_PARTS.find((part) => part.key === key)!;
}
