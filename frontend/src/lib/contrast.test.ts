import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

// Reads the color tokens from the stylesheet itself, so the test checks what the app really uses.
const css = readFileSync(join(import.meta.dirname, "..", "styles.css"), "utf8");

/** The text inside a block such as "@theme {", up to its own closing brace, nested blocks included. */
function block(opening: string) {
  const start = css.indexOf(opening);
  if (start === -1) throw new Error(`No ${opening} block in styles.css`);
  let depth = 0;
  for (let index = start + opening.length - 1; index < css.length; index++) {
    if (css[index] === "{") depth++;
    if (css[index] === "}" && --depth === 0) return css.slice(start + opening.length, index);
  }
  throw new Error(`The ${opening} block in styles.css isn't closed`);
}

function tokens(block: string) {
  const found = new Map<string, string>();
  for (const [, name, value] of block.matchAll(/--color-([a-z-]+):\s*([^;]+);/g)) found.set(name, value.trim());
  return found;
}

const light = tokens(block("@theme {"));
const dark = new Map([...light, ...tokens(block(".dark {"))]);

/** The token's color as a six-digit hex, following var() references. */
function hex(mode: Map<string, string>, name: string): string {
  const value = mode.get(name);
  if (!value) throw new Error(`No --color-${name}`);
  const reference = value.match(/^var\(--color-([a-z-]+)\)$/);
  if (reference) return hex(mode, reference[1]);
  if (/^#[0-9a-f]{3}$/i.test(value)) return "#" + [...value.slice(1)].map((digit) => digit + digit).join("");
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  throw new Error(`--color-${name} isn't a plain color: ${value}`);
}

function luminance(color: string) {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const channel = parseInt(color.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: string, second: string) {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

const SMALL_TEXT = ["ink", "muted-foreground", "marigold-text", "coral-text", "cerulean-text", "raspberry-text"];
const SURFACES = ["panel", "page", "grid", "popover"];

// Text on a fill, where both come from tokens.
const PAIRS = [
  ["raspberry-text", "late-tint"],
  ["cerulean-text", "today-tint"],
  ["muted-foreground", "page"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["popover-foreground", "popover"],
  ["foreground", "background"],
  ["accent-foreground", "accent"],
  ["destructive-foreground", "destructive"],
  ["callout-foreground", "callout"],
  // Brand fills, the same in both modes: badges, and the Won badge's white text.
  ["midnight", "sea-mist"],
  ["midnight", "sea-green"],
  ["midnight", "marigold"],
  ["midnight", "coral"],
];

describe.each([
  ["light", light],
  ["dark", dark],
])("in %s mode", (_, mode) => {
  test.each(SMALL_TEXT.flatMap((text) => SURFACES.map((surface) => [text, surface])))("%s on %s is at least 4.5:1", (text, surface) => {
    expect(contrast(hex(mode, text), hex(mode, surface))).toBeGreaterThanOrEqual(4.5);
  });

  test.each(PAIRS)("%s on %s is at least 4.5:1", (text, fill) => {
    expect(contrast(hex(mode, text), hex(mode, fill))).toBeGreaterThanOrEqual(4.5);
  });

  test("white on Midnight, for the Won badge, is at least 4.5:1", () => {
    expect(contrast("#ffffff", hex(mode, "midnight"))).toBeGreaterThanOrEqual(4.5);
  });
});

test("in dark mode, the brand Sea Green, Marigold and Coral are readable as small text", () => {
  for (const color of ["sea-green", "marigold", "coral"]) {
    for (const surface of ["panel", "page"]) expect(contrast(hex(dark, color), hex(dark, surface))).toBeGreaterThanOrEqual(4.5);
  }
});

test("dark mode gives the surfaces from docs/BRAND.md", () => {
  expect(hex(dark, "page")).toBe("#04232e");
  expect(hex(dark, "panel")).toBe("#000000");
  expect(hex(dark, "ink")).toBe("#cdd8db");
});

test("light mode keeps the figures in docs/spec.md", () => {
  expect(hex(light, "page")).toBe("#f0f4f5");
  expect(hex(light, "panel")).toBe("#ffffff");
  expect(hex(light, "ink")).toBe("#073b4c");
  expect(hex(light, "muted-foreground")).toBe("#4a6b78");
});
