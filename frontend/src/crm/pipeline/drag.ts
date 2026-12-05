import {
  closestCenter,
  type CollisionDetection,
  type DroppableContainer,
  KeyboardCode,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import type { Stage } from "@/crm/api";

/** What each card and column on the board tells dnd-kit about itself. */
export type Place = { stage: Stage; column?: boolean };

const placeOf = (container: DroppableContainer) => container.data.current as Place;

/** Finds the column first, by how far across the board the card is, then the closest card in it. */
export const closestInColumn: CollisionDetection = (args) => {
  const { pointerCoordinates, collisionRect, droppableContainers, droppableRects } = args;
  const x = pointerCoordinates?.x ?? collisionRect.left + collisionRect.width / 2;
  const distance = (container: DroppableContainer) => {
    const rect = droppableRects.get(container.id);
    return rect ? Math.abs(rect.left + rect.width / 2 - x) : Infinity;
  };
  const columns = droppableContainers.filter((container) => placeOf(container).column);
  const column = columns.reduce((best, next) => (distance(next) < distance(best) ? next : best));
  const cards = droppableContainers.filter((container) => !placeOf(container).column && placeOf(container).stage === placeOf(column).stage);
  return closestCenter({ ...args, droppableContainers: cards.length ? cards : [column] });
};

/** Left and right move a card to the next column, even an empty one. Up and down move it past the next card. */
export const moveByKeyboard: KeyboardCoordinateGetter = (event, { currentCoordinates, context }) => {
  const { over, collisionRect, droppableContainers, droppableRects } = context;
  const step = { [KeyboardCode.Left]: -1, [KeyboardCode.Right]: 1, [KeyboardCode.Up]: -1, [KeyboardCode.Down]: 1 }[event.code];
  if (!step || !over || !collisionRect) return;
  event.preventDefault();

  const { stage } = over.data.current as Place;
  const sideways = event.code === KeyboardCode.Left || event.code === KeyboardCode.Right;
  const edge = sideways ? "left" : "top";
  const choices = droppableContainers
    .getEnabled()
    .filter((container) => (sideways ? placeOf(container).column : !placeOf(container).column && placeOf(container).stage === stage))
    .flatMap((container) => ({ container, rect: droppableRects.get(container.id)! }))
    .filter(({ rect }) => rect)
    .sort((a, b) => a.rect[edge] - b.rect[edge]);
  const at = choices.findIndex(({ container }) => (sideways ? placeOf(container).stage === stage : container.id === over.id));
  const next = choices[at + step]?.rect;
  if (!next) return;
  return sideways
    ? { x: next.left + (next.width - collisionRect.width) / 2, y: currentCoordinates.y }
    : { x: currentCoordinates.x, y: next.top + (next.height - collisionRect.height) / 2 };
};
