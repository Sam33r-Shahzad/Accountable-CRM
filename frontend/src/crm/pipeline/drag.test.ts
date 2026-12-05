import type { ClientRect, DroppableContainer, KeyboardCoordinateGetter } from "@dnd-kit/core";
import { KeyboardCode } from "@dnd-kit/core";
import { expect, test, vi } from "vitest";
import { closestInColumn, moveByKeyboard, type Place } from "./drag";

const rect = (left: number, top: number, width = 100, height = 40): ClientRect => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
});

// Three columns side by side. New has two cards, Qualified one, and Proposal none.
const board: [string, Place, ClientRect][] = [
  ["column-New", { stage: "New", column: true }, rect(0, 0, 100, 400)],
  ["column-Qualified", { stage: "Qualified", column: true }, rect(120, 0, 100, 400)],
  ["column-Proposal", { stage: "Proposal", column: true }, rect(240, 0, 100, 400)],
  ["a", { stage: "New" }, rect(0, 10)],
  ["b", { stage: "New" }, rect(0, 60)],
  ["c", { stage: "Qualified" }, rect(120, 10)],
];
const containers = board.map(([id, place]) => ({ id, data: { current: place } }) as unknown as DroppableContainer);
const droppableRects = new Map(board.map(([id, , box]) => [id, box]));
const byId = (id: string) => containers.find((container) => container.id === id)!;

const landsOn = (pointer: { x: number; y: number }) =>
  closestInColumn({
    active: { id: "dragged" },
    collisionRect: rect(pointer.x - 50, pointer.y - 20),
    droppableRects,
    droppableContainers: containers,
    pointerCoordinates: pointer,
  } as Parameters<typeof closestInColumn>[0])[0]?.id;

test("a card lands on the closest card in the column under the pointer", () => {
  expect(landsOn({ x: 50, y: 80 })).toBe("b");
  expect(landsOn({ x: 50, y: 25 })).toBe("a");
  // Lower in Qualified than its only card, but still in Qualified, not on a card in New.
  expect(landsOn({ x: 170, y: 300 })).toBe("c");
});

test("a card dragged over an empty column lands on the column itself", () => {
  expect(landsOn({ x: 290, y: 100 })).toBe("column-Proposal");
});

test("without a pointer, as with the keyboard, the dragged card's middle decides the column", () => {
  const found = closestInColumn({
    active: { id: "dragged" },
    collisionRect: rect(240, 100),
    droppableRects,
    droppableContainers: containers,
    pointerCoordinates: null,
  } as Parameters<typeof closestInColumn>[0]);
  expect(found[0].id).toBe("column-Proposal");
});

/** Presses a key while the card being moved is over `overId`, and returns where it goes and whether the key was used. */
function press(code: string, overId: string | null, at = { x: 50, y: 30 }) {
  const event = { code, preventDefault: vi.fn() } as unknown as KeyboardEvent;
  const over = overId ? { id: overId, data: byId(overId).data } : null;
  const context = {
    over,
    collisionRect: rect(at.x - 50, at.y - 20),
    droppableContainers: { getEnabled: () => containers },
    droppableRects,
  };
  const goesTo = moveByKeyboard(event, { currentCoordinates: at, context } as unknown as Parameters<KeyboardCoordinateGetter>[1]);
  return { goesTo, used: vi.mocked(event.preventDefault).mock.calls.length > 0 };
}

// Positions are the card's top-left corner, and a card is as wide as a column.
test("right and left move a card into the next column, even an empty one", () => {
  expect(press(KeyboardCode.Right, "a").goesTo).toEqual({ x: 120, y: 30 });
  expect(press(KeyboardCode.Right, "c", { x: 170, y: 30 }).goesTo).toEqual({ x: 240, y: 30 });
  expect(press(KeyboardCode.Left, "column-Proposal", { x: 290, y: 30 }).goesTo).toEqual({ x: 120, y: 30 });
});

test("down and up move a card past the next card in its column", () => {
  expect(press(KeyboardCode.Down, "a").goesTo).toEqual({ x: 50, y: 60 });
  expect(press(KeyboardCode.Up, "b", { x: 50, y: 80 }).goesTo).toEqual({ x: 50, y: 10 });
});

test("at the edge of the board, or of a column, the card stays put", () => {
  expect(press(KeyboardCode.Left, "a")).toEqual({ goesTo: undefined, used: true });
  expect(press(KeyboardCode.Up, "a")).toEqual({ goesTo: undefined, used: true });
  expect(press(KeyboardCode.Right, "column-Proposal", { x: 290, y: 30 }).goesTo).toBeUndefined();
});

test("other keys, and keys pressed when not over anything, are left alone", () => {
  expect(press("KeyA", "a")).toEqual({ goesTo: undefined, used: false });
  expect(press(KeyboardCode.Right, null)).toEqual({ goesTo: undefined, used: false });
});
