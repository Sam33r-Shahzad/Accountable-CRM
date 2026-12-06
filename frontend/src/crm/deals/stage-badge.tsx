import type { Stage } from "@/crm/api";
import { STAGES } from "@/crm/deals/stages";

/**
 * Won and Lost are filled. Open stages are a square of their color, as small text on Cerulean is hard to read.
 * The fills and their text are brand colors, the same in both modes.
 */
export function StageBadge({ stage }: { stage: Stage }) {
  if (stage === "Won") return <span className="rounded-md bg-midnight px-2 py-0.5 text-xs font-semibold text-white">Won</span>;
  if (stage === "Lost") return <span className="rounded-md bg-sea-mist px-2 py-0.5 text-xs font-semibold text-midnight">Lost</span>;
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className="size-2.5 rounded-[3px]" style={{ background: STAGES[stage].color }} />
      {stage}
    </span>
  );
}

export function LateBadge() {
  return <span className="rounded-md bg-late-tint px-2 py-0.5 font-sans text-xs font-semibold text-raspberry-text">Late</span>;
}
