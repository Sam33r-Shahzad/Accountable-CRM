import type { Deal, Stage } from "@/crm/api";
import { today } from "@/lib/dates";

/** In pipeline order, each with its usual probability of close. The backend applies them when a stage changes. */
export const STAGES: Record<Stage, { probability: number; color: string }> = {
  New: { probability: 10, color: "var(--color-sea-green)" },
  Qualified: { probability: 25, color: "var(--color-marigold)" },
  Proposal: { probability: 50, color: "var(--color-coral)" },
  Negotiation: { probability: 75, color: "var(--color-cerulean)" },
  Won: { probability: 100, color: "var(--color-midnight)" },
  Lost: { probability: 0, color: "var(--color-sea-mist)" },
};

export const STAGE_NAMES = Object.keys(STAGES) as Stage[];

export const isClosed = (stage: Stage) => stage === "Won" || stage === "Lost";

/** Still open after its expected close date. */
export const isLate = (deal: Pick<Deal, "stage" | "close_date">, now = today()) => !isClosed(deal.stage) && deal.close_date < now;
