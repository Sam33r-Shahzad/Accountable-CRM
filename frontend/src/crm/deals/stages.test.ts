import { expect, test } from "vitest";
import { isLate } from "./stages";

test.each([
  ["New", "2026-12-03", true],
  ["New", "2026-12-04", false],
  ["Negotiation", "2025-12-31", true],
  ["Won", "2026-12-03", false],
  ["Lost", "2026-12-03", false],
] as const)("a %s deal due %s on Dec 4, 2026: late is %s", (stage, close_date, late) =>
  expect(isLate({ stage, close_date }, "2026-12-04")).toBe(late),
);
