import { shortMoney } from "../../lib/money";
import { AXIS_TEXT } from "./axes";

export const MONTH_CHART = {
  top: 28,
  axisWidth: 52,
  monthsHeight: 24,
  columnWidth: 18,
};

export const MUTED_AXIS_TEXT = { ...AXIS_TEXT, fill: "var(--color-muted)" };

export function centsAxis(cents: number) {
  return shortMoney(cents / 100);
}

type LabelProps = { x?: number | string; y?: number | string; width?: number | string; index?: number };

export function soFarOver(last: number) {
  return function SoFar({ x = 0, y = 0, width = 0, index }: LabelProps) {
    if (index !== last) return null;
    return (
      <text
        x={Number(x) + Number(width) / 2}
        y={Number(y) - 8}
        textAnchor="middle"
        style={{ ...AXIS_TEXT, fill: "var(--color-ink)", fontWeight: 500 }}
      >
        so far
      </text>
    );
  };
}
