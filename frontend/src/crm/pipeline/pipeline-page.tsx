import {
  type Active,
  type Announcements,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  type Over,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useMemo, useState } from "react";
import { Loaded } from "@/components/loaded";
import { PageHead } from "@/components/page";
import { type Deal, type Stage, useDeals } from "@/crm/api";
import { DealForm } from "@/crm/deals/deal-form";
import { isClosed, STAGE_NAMES } from "@/crm/deals/stages";
import { columnsOf, moveDeal, totals } from "@/crm/pipeline/board";
import { CardFace } from "@/crm/pipeline/card";
import { Column } from "@/crm/pipeline/column";
import { closestInColumn, moveByKeyboard, type Place } from "@/crm/pipeline/drag";
import { useMoves } from "@/crm/pipeline/use-moves";
import { total } from "@/lib/money";

export function PipelinePage() {
  const query = useDeals();
  return <Loaded query={query}>{(deals) => <Board saved={deals} />}</Loaded>;
}

function Board({ saved }: { saved: Deal[] }) {
  const { deals, move } = useMoves(saved);
  const [adding, setAdding] = useState<Stage>();
  // The card being dragged, and where it would go in a column it has been dragged into.
  const [dragged, setDragged] = useState<Deal>();
  const [entered, setEntered] = useState<{ stage: Stage; place: number }>();

  const counted = useMemo(() => columnsOf(deals), [deals]);
  const shown = useMemo(
    () => (dragged && entered ? columnsOf(moveDeal(deals, dragged.id, entered.stage, entered.place)) : counted),
    [deals, counted, dragged, entered],
  );
  const open = totals(deals.filter((deal) => !isClosed(deal.stage)));

  const sensors = useSensors(
    // A few pixels, so clicking a card's name still opens the deal.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: moveByKeyboard }),
  );

  function dragOver({ active, over }: { active: Active; over: Over | null }) {
    if (!over || !dragged) return;
    const { stage, column } = over.data.current as Place;
    if (stage === (entered?.stage ?? dragged.stage)) return; // dnd-kit makes room within a column itself
    const cards = shown[stage];
    const rect = active.rect.current.translated;
    const below = rect && rect.top + rect.height / 2 > over.rect.top + over.rect.height / 2;
    setEntered({ stage, place: column ? cards.length : cards.findIndex((deal) => deal.id === over.id) + (below ? 1 : 0) });
  }

  function dragEnd({ over }: { over: Over | null }) {
    if (over && dragged) {
      const { stage, column } = over.data.current as Place;
      const place = column ? 0 : shown[stage].findIndex((deal) => deal.id === over.id);
      if (stage !== dragged.stage || counted[stage][place]?.id !== dragged.id) move(dragged, stage, place);
    }
    stopDragging();
  }

  function stopDragging() {
    setDragged(undefined);
    setEntered(undefined);
  }

  /** Read out by a screen reader. */
  const where = ({ over }: { over: Over | null }) => {
    if (!over || !dragged) return;
    const { stage, column } = over.data.current as Place;
    const place = column ? 1 : shown[stage].findIndex((deal) => deal.id === over.id) + 1;
    return `${dragged.name} is in ${stage}, at place ${place}.`;
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${deals.find((deal) => deal.id === active.id)?.name}.`,
    onDragOver: where,
    onDragEnd: (event) => `Dropped. ${where(event) ?? ""}`,
    onDragCancel: () => "Canceled. The deal is back where it was.",
  };

  return (
    <div className="flex h-[calc(100vh-52px)] min-h-[560px] flex-col">
      <PageHead title="Pipeline">
        <dl className="flex gap-8 text-right">
          {[
            ["Open pipeline", open.value],
            ["Expected revenue", open.expected],
          ].map(([label, cents]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-mono text-lg leading-6 font-semibold">{total(Number(cents))}</dd>
            </div>
          ))}
        </dl>
      </PageHead>
      <DndContext
        sensors={sensors}
        collisionDetection={closestInColumn}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable: "Press space to pick up the deal, the arrow keys to move it, space to drop it, or escape to cancel.",
          },
        }}
        onDragStart={({ active }) => setDragged(deals.find((deal) => deal.id === active.id))}
        onDragOver={dragOver}
        onDragEnd={dragEnd}
        onDragCancel={stopDragging}
      >
        <div className="grid min-h-0 flex-1 grid-cols-6 gap-3">
          {STAGE_NAMES.map((stage) => (
            <Column key={stage} stage={stage} deals={shown[stage]} counted={counted[stage]} onAdd={setAdding} />
          ))}
        </div>
        <DragOverlay className="pointer-events-none">{dragged && <CardFace deal={dragged} lifted />}</DragOverlay>
      </DndContext>
      {adding && <DealForm start={{ stage: adding }} onClose={() => setAdding(undefined)} />}
    </div>
  );
}
