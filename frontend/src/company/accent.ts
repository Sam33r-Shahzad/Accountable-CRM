import cases from "../../../shared/accent-cases.json";


export const ACCENT_FORMAT_MESSAGE = cases.messages.format;
export const ACCENT_LIGHT_MESSAGE = cases.messages.light;

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;
const LEAST_CONTRAST = 4.5;

function linear(channel: number): number {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function contrastWithWhite(color: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16));
  const luminance = 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
  return 1.05 / (luminance + 0.05);
}

export function isHexColor(typed: string): boolean {
  return HEX_COLOR.test(typed.trim());
}

export function accentProblem(typed: string): string | undefined {
  const color = typed.trim();
  if (!HEX_COLOR.test(color)) return ACCENT_FORMAT_MESSAGE;
  return contrastWithWhite(color) < LEAST_CONTRAST ? ACCENT_LIGHT_MESSAGE : undefined;
}

export function keptAccent(typed: string): string {
  return typed.trim().toUpperCase();
}
