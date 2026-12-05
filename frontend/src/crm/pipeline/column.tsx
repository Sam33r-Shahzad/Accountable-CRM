import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import type { Deal, Stage } from "@/crm/api";
import { StageBadge } from "@/crm/deals/stage-badge";
import { isClosed } from "@/crm/deals/stages";
import { totals } from "@/crm/pipeline/board";
import { Card } from "@/crm/pipeline/card";
import type { Place } from "@/crm/pipeline/drag";
import { plural, total } from "@/lib/money";

/** A card being dragged shows in `deals` at once, but is only `counted` here once it's dropped. */
export function Column({ stage, deals, counted, onAdd }: { stage: Stage; deals: Deal[]; counted: Deal[]; onAdd: (stage: Stage) => void }) {
  const { setNodeRef } = useDroppable({ id: stage, data: { stage, column: true } satisfies Place });
  const ids = useMemo(() => deals.map((deal) => deal.id), [deals]);
  const { value, expected } = totals(counted);
  return (
    <section aria-label={stage} ref={setNodeRef} className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl bg-grid">
      <header className="px-3 pt-3 pb-2">
        <div className="flex items-center justify-between font-semibold">
          <h2>
            <StageBadge stage={stage} />
          </h2>
          <Button variant="ghost" size="icon-xs" aria-label={`Add deal to ${stage}`} onClick={() => onAdd(stage)}>
            <Plus />
          </Button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{plural(counted.length, "deal")}</p>
        <p className="font-mono font-semibold">{total(value)}</p>
        <p className="min-h-4 font-mono text-xs text-muted-foreground">{!isClosed(stage) && `${total(expected)} expected`}</p>
      </header>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className="grid flex-1 grid-cols-1 content-start gap-2 overflow-y-auto p-2 pt-0.5">
          {deals.map((deal) => (
            <Card key={deal.id} deal={deal} />
          ))}
        </ul>
      </SortableContext>
    </section>
  );
}
