import type { Deal, Stage } from "@/crm/api";
import { isClosed, STAGE_NAMES, STAGES } from "@/crm/deals/stages";
import { today } from "@/lib/dates";

export function columnsOf(deals: Deal[]) {
  const columns = Object.fromEntries(STAGE_NAMES.map((stage) => [stage, [] as Deal[]])) as Record<Stage, Deal[]>;
  for (const deal of deals) columns[deal.stage].push(deal);
  return columns;
}

export function totals(deals: Deal[]) {
  return {
    value: deals.reduce((sum, deal) => sum + deal.value_cents, 0),
    expected: Math.round(deals.reduce((sum, deal) => sum + deal.value_cents * deal.probability, 0) / 100),
  };
}

export function moveDeal(deals: Deal[], id: number, stage: Stage, place: number): Deal[] {
  const deal = deals.find((deal) => deal.id === id);
  if (!deal) return deals;
  const moved = { ...deal, stage };
  if (stage !== deal.stage) {
    moved.probability = STAGES[stage].probability;
    moved.close_date = isClosed(stage) ? today() : deal.expected_close_date;
  }
  const others = deals.filter((other) => other.id !== id);
  const column = others.filter((other) => other.stage === stage);
  column.splice(place, 0, moved);
  return [...others.filter((other) => other.stage !== stage), ...column];
}
