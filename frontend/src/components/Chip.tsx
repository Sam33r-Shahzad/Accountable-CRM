import type { ReactNode } from "react";

const TONES = {
  seaGreen: "bg-sea-green text-midnight",
  marigold: "bg-marigold text-midnight",
  coral: "bg-coral text-midnight",
  info: "bg-chip-info text-white",
  won: "bg-ink text-on-won",
  alert: "bg-chip-alert text-white",
  quiet: "bg-page text-muted in-[tr:hover]:bg-panel",
  quietOnPage: "bg-panel text-muted",
  archived: "bg-archived text-ink",
  bare: "text-muted",
};

export type ChipTone = keyof typeof TONES;

export function Chip({ tone, children }: { tone: ChipTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex h-[22px] items-center rounded-full px-2.5 text-[13px] leading-[18px] font-semibold whitespace-nowrap ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
