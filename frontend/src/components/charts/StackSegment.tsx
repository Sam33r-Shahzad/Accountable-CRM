import { Rectangle, type BarShapeProps } from "recharts";

import { niceTop } from "./axes";

export const STACK_GAP = 2;
const RADIUS = 4;
export const LEAST_HEIGHT = 4 + STACK_GAP;
const ROUNDS = 8;

export type StackScale = {
  top: number;
  drawn: (value: number) => number;
};

export function stackScale(columns: number[][], plotHeight: number): StackScale {
  const most = Math.max(1, ...columns.map((values) => values.filter((value) => value > 0).length));
  const least = Math.min(LEAST_HEIGHT, plotHeight / (2 * most));
  const drawnUnder = (top: number) => {
    const smallest = (least * top) / plotHeight;
    return (value: number) => (value > 0 ? Math.max(value, smallest) : 0);
  };
  const tallest = (drawn: (value: number) => number) =>
    Math.max(...columns.map((values) => values.reduce((sum, value) => sum + drawn(value), 0)));

  let top = niceTop(tallest((value) => value));
  for (let round = 0; round < ROUNDS; round++) {
    const needed = niceTop(tallest(drawnUnder(top)));
    if (needed <= top) break;
    top = needed;
  }
  return { top, drawn: drawnUnder(top) };
}

type Props = {
  bar: BarShapeProps;
  fill: string;
  onAnother: boolean;
  onTop: boolean;
};

export function StackSegment({ bar, fill, onAnother, onTop }: Props) {
  const gap = onAnother ? Math.min(STACK_GAP, bar.height / 2) : 0;
  const height = bar.height - gap;
  if (height <= 0) return null;
  return (
    <Rectangle
      x={bar.x}
      y={bar.y}
      width={bar.width}
      height={height}
      radius={onTop ? [RADIUS, RADIUS, 0, 0] : 0}
      fill={fill}
    />
  );
}
