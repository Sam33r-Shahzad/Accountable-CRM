import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "cn";
import { memo } from "react";
import { Link } from "react-router";
import type { Deal } from "@/crm/api";
import { LateBadge } from "@/crm/deals/stage-badge";
import { isLate } from "@/crm/deals/stages";
import type { Place } from "@/crm/pipeline/drag";
import { showDate } from "@/lib/dates";
import { money } from "@/lib/money";

/** Kept apart from the dragging, so moving one card doesn't draw all the others again. */
export const CardFace = memo(function CardFace({ deal, lifted }: { deal: Deal; lifted?: boolean }) {
  return (
    <div className={cn("rounded-xl bg-panel p-3 text-[13px] leading-[18px]", lifted && "cursor-grabbing shadow-lg")}>
      <Link to={`/deals/${deal.id}`} draggable={false} className="font-semibold wrap-anywhere hover:underline">
        {deal.name}
      </Link>
      <p className="truncate text-muted-foreground">{deal.organization_name}</p>
      <p className="mt-2 flex flex-wrap items-center justify-between gap-x-1 font-mono font-semibold">
        {money(deal.value_cents)}
        {isLate(deal) && <LateBadge />}
      </p>
      <p className="font-mono text-xs text-muted-foreground">{showDate(deal.close_date)}</p>
    </div>
  );
});

export function Card({ deal }: { deal: Deal }) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: deal.id,
    data: { stage: deal.stage } satisfies Place,
    attributes: { role: "group", roleDescription: "deal you can move" },
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("cursor-grab rounded-xl", isDragging && "opacity-40")}
      {...attributes}
      {...listeners}
      aria-label={deal.name}
    >
      <CardFace deal={deal} />
    </li>
  );
}
