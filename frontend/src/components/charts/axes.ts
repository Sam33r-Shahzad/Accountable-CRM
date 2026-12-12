export const AXIS_TEXT = { fontSize: 12, fontFamily: "var(--font-mono)" };

export function niceTop(value: number) {
  const power = 10 ** Math.floor(Math.log10(value));
  const scaled = value / power;
  const step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 2.5 ? 2.5 : scaled <= 5 ? 5 : 10;
  return step * power;
}
