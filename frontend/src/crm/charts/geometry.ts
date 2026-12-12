export const FUNNEL_SIDE = 196;
export const FUNNEL_ROUND = 6;
const NARROWEST = 100;
const NARROWEST_LAST = 60;
const SPOUT = 0.68;

export function funnelWidths(values: number[], width: number) {
  const room = width - FUNNEL_SIDE - FUNNEL_ROUND;
  const widest = Math.max(values[0], 1);
  const last = values.length - 1;
  const widths = values.map((value, index) =>
    Math.max((value / widest) * room, index === last ? NARROWEST_LAST : NARROWEST),
  );
  widths.push(widths[last] * SPOUT);
  return widths;
}

export const REVENUE_MARGIN = { top: 30, right: 64, bottom: 28, left: 36 };

export const MONEY_LABEL = { rise: 5, height: 9 };

export function revenueY(value: number, height: number, top: number, bottom: number) {
  return REVENUE_MARGIN.top + ((top - value) / (top - bottom)) * (height - REVENUE_MARGIN.top);
}

export function moneyLabelOnFill(gridLine: number, fillTop: number) {
  const middle = gridLine - MONEY_LABEL.rise - MONEY_LABEL.height / 2;
  return middle >= fillTop;
}

export function revenueEdges(width: number, height: number, months: number, top: number) {
  const { top: above, right, bottom, left } = REVENUE_MARGIN;
  const last = months - 1;
  const perMonth = (width - left - right) / last;
  return {
    left: -left / perMonth,
    right: last + right / perMonth,
    bottom: (-top * bottom) / (height - above - bottom),
  };
}
