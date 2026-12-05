import { expect, test } from "vitest";
import { money, moneyInput, parseMoney, plural, total } from "./money";

test("money shows cents only when there are some", () => {
  expect(money(1_250_000)).toBe("$12,500");
  expect(money(1_250_050)).toBe("$12,500.50");
  expect(money(0)).toBe("$0");
  expect(money(99_999_999_999)).toBe("$999,999,999.99");
  expect(total(13_352_550)).toBe("$133,526");
});

test.each([
  ["12500", 1_250_000],
  ["$12,500.50", 1_250_050],
  ["0.1", 10],
  ["19.99", 1999],
  [" 5. ", 500],
  ["", undefined],
  ["-5", undefined],
  ["1.234", undefined],
  ["ten", undefined],
])("reads %j as %j cents", (text, cents) => expect(parseMoney(text)).toBe(cents));

test("a value survives being edited", () => {
  for (const cents of [0, 5, 1999, 1_250_000, 99_999_999_999]) expect(parseMoney(moneyInput(cents))).toBe(cents);
});

test("plural", () => {
  expect([plural(1, "deal"), plural(2, "deal"), plural(0, "activity"), plural(1, "activity")]).toEqual([
    "1 deal",
    "2 deals",
    "0 activities",
    "1 activity",
  ]);
});
