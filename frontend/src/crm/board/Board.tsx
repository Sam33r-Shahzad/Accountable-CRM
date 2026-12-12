import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useSensor,
  useSensors,
  type ClientRect,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { STAGES, columns as toColumns, type Move } from "../deals";
import type { Deal, Stage } from "../queries";
import { Column } from "./Column";
import { DealCardLifted, type PickUpListeners } from "./DealCard";

const CARD_GAP = 8;
const SETTLE_LIMIT_MS = 200;
const NO_DEAL = "no-deal";

const KEYBOARD_CODES = { start: ["Space"], cancel: ["Escape"], end: ["Space"] };

const columnUnderCard: CollisionDetection = ({ collisionRect, droppableRects, droppableContainers }) => {
  const middle = collisionRect.left + collisionRect.width / 2;
  let closest: (typeof droppableContainers)[number] | null = null;
  let closestDistance = Infinity;
  for (const container of droppableContainers) {
    const rect = droppableRects.get(container.id);
    if (!rect) continue;
    const distance = Math.abs(rect.left + rect.width / 2 - middle);
    if (distance < closestDistance) {
      closest = container;
      closestDistance = distance;
    }
  }
  return closest ? [{ id: closest.id, data: { droppableContainer: closest, value: closestDistance } }] : [];
};

const AUTO_SCROLL = { threshold: { x: 0, y: 0.2 }, acceleration: 14 };

type Slot = { id: number; top: number; height: number };
type Drop = { stage: Stage; beforeId: number | null; place: number };
type Point = { x: number; y: number };

function measureColumn(list: HTMLDivElement, skipId: number): Slot[] {
  const slots: Slot[] = [];
  for (const card of list.querySelectorAll<HTMLElement>("[data-deal-id]")) {
    const id = Number(card.dataset.dealId);
    if (id !== skipId) slots.push({ id, top: card.offsetTop, height: card.offsetHeight });
  }
  return slots;
}

function heightOfPlace(slots: Slot[], place: number): number {
  const middle = (slot: Slot) => slot.top + slot.height / 2;
  if (slots.length === 0) return 0;
  if (place <= 0) return slots[0].top;
  if (place >= slots.length) return slots[slots.length - 1].top + slots[slots.length - 1].height;
  return (middle(slots[place - 1]) + middle(slots[place])) / 2;
}

function dropPoint(slots: Slot[], y: number): { beforeId: number | null; place: number } {
  let low = 0;
  let high = slots.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (slots[middle].top + slots[middle].height / 2 > y) high = middle;
    else low = middle + 1;
  }
  return { beforeId: slots[low]?.id ?? null, place: low };
}

function slotsIn(measured: Map<Stage, Slot[]>, stage: Stage, list: HTMLDivElement, skipId: number): Slot[] {
  let slots = measured.get(stage);
  if (!slots) {
    slots = measureColumn(list, skipId);
    measured.set(stage, slots);
  }
  return slots;
}

function heightInList(list: HTMLDivElement, rect: { top: number; height: number }): number {
  return rect.top + rect.height / 2 - list.getBoundingClientRect().top + list.scrollTop;
}

function stageOf(columns: Record<Stage, Deal[]>, dealId: number): Stage | undefined {
  return STAGES.find((stage) => columns[stage].some((deal) => deal.id === dealId));
}

function idAfter(column: Deal[], dealId: number): number | null {
  return column[column.findIndex((deal) => deal.id === dealId) + 1]?.id ?? null;
}

type ColumnsProps = {
  columns: Record<Stage, Deal[]>;
  today: string;
  draggingId: number | null;
  draggingStage: Stage | null;
  landedId: number | null;
  landedStage: Stage | null;
  drop: Drop | null;
  step: number;
  onAdd: (stage: Stage) => void;
  listRef: (stage: Stage, element: HTMLDivElement | null) => void;
};

function Columns({
  columns,
  today,
  draggingId,
  draggingStage,
  landedId,
  landedStage,
  drop,
  step,
  onAdd,
  listRef,
}: ColumnsProps) {
  const [armedId, setArmedId] = useState<number | null>(null);
  const { listeners, setNodeRef } = useDraggable({ id: armedId ?? NO_DEAL, disabled: armedId === null });
  const listenersRef = useRef(listeners);
  useLayoutEffect(() => {
    listenersRef.current = listeners;
  }, [listeners]);

  const pickUp = useMemo<PickUpListeners>(() => {
    function arm(card: HTMLElement) {
      flushSync(() => setArmedId(Number(card.dataset.dealId)));
      setNodeRef(card);
    }
    return {
      onPointerDown(event) {
        arm(event.currentTarget);
        listenersRef.current?.onPointerDown?.(event);
      },
      onKeyDown(event) {
        if (!KEYBOARD_CODES.start.includes(event.code)) return;
        arm(event.currentTarget);
        listenersRef.current?.onKeyDown?.(event);
      },
    };
  }, [setNodeRef]);

  return (
    <div
      data-dragging={draggingId !== null}
      className="grid min-h-0 flex-1 grid-cols-[repeat(6,minmax(0,1fr))] gap-2 px-5 pb-4"
    >
      {STAGES.map((stage) => (
        <Column
          key={stage}
          stage={stage}
          deals={columns[stage]}
          today={today}
          draggingId={draggingStage === stage ? draggingId : null}
          landedId={landedStage === stage ? landedId : null}
          place={drop?.stage === stage ? drop.place : null}
          step={draggingStage === stage || drop?.stage === stage ? step : 0}
          pickUp={pickUp}
          onAdd={onAdd}
          listRef={listRef}
        />
      ))}
    </div>
  );
}

type Props = {
  deals: Deal[];
  today: string;
  onMove: (move: Move) => void;
  onAdd: (stage: Stage) => void;
};

export function Board({ deals, today, onMove, onAdd }: Props) {
  const columns = useMemo(() => toColumns(deals), [deals]);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [landedId, setLandedId] = useState<number | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);
  const [step, setStep] = useState(0);

  const dropRef = useRef<Drop | null>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lists = useRef(new Map<Stage, HTMLDivElement>());
  const slots = useRef(new Map<Stage, Slot[]>());

  const listRef = useCallback((stage: Stage, element: HTMLDivElement | null) => {
    if (element) lists.current.set(stage, element);
    else lists.current.delete(stage);
  }, []);

  const columnsRef = useRef(columns);
  useLayoutEffect(() => {
    columnsRef.current = columns;
  }, [columns]);

  const stepWithinColumn = useCallback((dealId: number, card: ClientRect, { x, y }: Point, direction: 1 | -1) => {
    const drop = dropRef.current;
    const stage = drop?.stage ?? stageOf(columnsRef.current, dealId);
    const list = stage ? lists.current.get(stage) : undefined;
    if (!stage || !list) return undefined;

    const measured = slotsIn(slots.current, stage, list, dealId);
    const beforeId = drop ? drop.beforeId : idAfter(columnsRef.current[stage], dealId);
    const place = beforeId === null ? measured.length : measured.findIndex((slot) => slot.id === beforeId);
    const target = Math.max(0, Math.min(measured.length, place + direction));
    return { x, y: y + heightOfPlace(measured, target) - heightInList(list, card) };
  }, []);

  const stepByPlace = useCallback<KeyboardCoordinateGetter>(
    (event, { active, currentCoordinates, context: { collisionRect } }) => {
      if (!collisionRect) return undefined;
      if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
        event.preventDefault();
        const across = collisionRect.width + CARD_GAP;
        return { x: currentCoordinates.x + (event.code === "ArrowRight" ? across : -across), y: currentCoordinates.y };
      }
      if (event.code !== "ArrowUp" && event.code !== "ArrowDown") return undefined;
      event.preventDefault();
      return stepWithinColumn(active as number, collisionRect, currentCoordinates, event.code === "ArrowDown" ? 1 : -1);
    },
    [stepWithinColumn],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: stepByPlace,
      keyboardCodes: KEYBOARD_CODES,
      scrollBehavior: "auto",
    }),
  );

  const setDropState = useCallback((next: Drop | null) => {
    const current = dropRef.current;
    if (current?.stage === next?.stage && current?.beforeId === next?.beforeId) return;
    dropRef.current = next;
    setDrop(next);
  }, []);

  const finish = useCallback(() => {
    setDraggingId(null);
    setDropState(null);
    slots.current.clear();
  }, [setDropState]);

  const settle = useCallback(() => {
    if (settleTimer.current === null) return;
    clearTimeout(settleTimer.current);
    settleTimer.current = null;
    finish();
  }, [finish]);

  function handleDragStart({ active }: DragStartEvent) {
    settle();
    setDraggingId(active.id as number);
    slots.current.clear();
  }

  function findDrop({ active, over }: Pick<DragMoveEvent, "active" | "over">): Drop | null {
    const list = over ? lists.current.get(over.id as Stage) : undefined;
    const rect = active.rect.current.translated;
    if (!over || !list || !rect) return null;
    setStep(rect.height + CARD_GAP);
    const stage = over.id as Stage;
    const measured = slotsIn(slots.current, stage, list, active.id as number);
    return { stage, ...dropPoint(measured, heightInList(list, rect)) };
  }

  function handleDragMove(event: DragMoveEvent) {
    setDropState(findDrop(event));
  }

  function handleDragEnd(event: DragEndEvent) {
    const target = findDrop(event) ?? dropRef.current;
    const dealId = event.active.id as number;
    const deal = deals.find((item) => item.id === dealId);
    if (!target || !deal) return finish();

    if (deal.stage === target.stage && idAfter(columns[deal.stage], dealId) === target.beforeId) return finish();

    settleTimer.current = setTimeout(settle, SETTLE_LIMIT_MS);
    onMove({ dealId, stage: target.stage, beforeDealId: target.beforeId });
    setLandedId(dealId);
  }

  useLayoutEffect(settle, [deals, settle]);

  useEffect(() => {
    if (landedId === null) return;
    const timer = setTimeout(() => setLandedId(null), 400);
    return () => clearTimeout(timer);
  }, [landedId]);

  const activeDeal = draggingId === null ? undefined : deals.find((deal) => deal.id === draggingId);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={columnUnderCard}
      autoScroll={AUTO_SCROLL}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
      onDragCancel={finish}
    >
      <p id="board-instructions" className="sr-only">
        Press Space to pick up a deal, use the arrow keys to move it, and press Space to drop it. Press Enter to open
        it.
      </p>
      <Columns
        columns={columns}
        today={today}
        draggingId={draggingId}
        draggingStage={activeDeal?.stage ?? null}
        landedId={landedId}
        landedStage={deals.find((deal) => deal.id === landedId)?.stage ?? null}
        drop={drop}
        step={step}
        onAdd={onAdd}
        listRef={listRef}
      />
      <DragOverlay dropAnimation={null}>{activeDeal && <DealCardLifted deal={activeDeal} today={today} />}</DragOverlay>
    </DndContext>
  );
}
