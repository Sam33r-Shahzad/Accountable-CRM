import { expect, test } from "vitest";
import type { Deal, Stage } from "@/crm/api";
import { today } from "@/lib/dates";
import { columnsOf, moveDeal, totals } from "./board";

const deal = (id: number, stage: Stage, value_cents = 100, probability = 10) =>
  ({ id, stage, value_cents, probability, close_date: "2099-01-31", expected_close_date: "2099-01-31" }) as Deal;

const ids = (deals: Deal[], stage: Stage) => columnsOf(deals)[stage].map((deal) => deal.id);

test("totals round only once everything is added up", () => {
  // 0.4 cents of expected revenue each
  expect(totals([1, 2, 3, 4].map((id) => deal(id, "New", 4)))).toEqual({ value: 16, expected: 2 });
  expect(totals([])).toEqual({ value: 0, expected: 0 });
});

test("moving within a column changes only its place", () => {
  const deals = [deal(1, "New", 100, 33), deal(2, "New"), deal(3, "New")];
  const moved = moveDeal(deals, 1, "New", 2);
  expect(ids(moved, "New")).toEqual([2, 3, 1]);
  expect(moved.at(-1)).toEqual(deals[0]);
  expect(ids(moveDeal(deals, 3, "New", 0), "New")).toEqual([3, 1, 2]);
});

test("moving to another column changes its probability and the totals", () => {
  const deals = [deal(1, "New"), deal(2, "Proposal"), deal(3, "Proposal")];
  const moved = moveDeal(deals, 1, "Proposal", 1);
  expect(ids(moved, "Proposal")).toEqual([2, 1, 3]);
  expect(ids(moved, "New")).toEqual([]);
  expect(totals([moved.find((deal) => deal.id === 1)!])).toEqual({ value: 100, expected: 50 });
});

test("closing and reopening", () => {
  const won = moveDeal([deal(1, "New")], 1, "Won", 0);
  expect(won[0]).toMatchObject({ probability: 100, close_date: today() });
  expect(moveDeal(won, 1, "New", 0)[0]).toMatchObject({ probability: 10, close_date: "2099-01-31" });
});
