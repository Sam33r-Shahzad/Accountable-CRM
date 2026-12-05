import { afterEach, describe, expect, test, vi } from "vitest";
import { followUpState, fromTimeInput, showDate, showDay, showTime, timeInput, today } from "./dates";

afterEach(() => void vi.useRealTimers());

// Far ahead of and behind UTC.
describe.each([
  ["Pacific/Auckland", "2026-12-05", "Dec 5, 2026", "9:30 AM"],
  ["America/Los_Angeles", "2026-12-04", "Dec 4, 2026", "12:30 PM"],
])("in %s", (zone, date, day, time) => {
  const moment = "2026-12-04T20:30:00Z";

  test("dates and times are this computer's own", () => {
    vi.stubEnv("TZ", zone);
    vi.useFakeTimers({ now: new Date(moment) });
    expect(today()).toBe(date);
    expect(showDay(moment)).toBe(day);
    expect(showTime(moment).replace(/\s/g, " ")).toBe(time);
    expect(fromTimeInput(timeInput(new Date(moment)))).toBe("2026-12-04T20:30:00.000Z");
    vi.unstubAllEnvs();
  });

  test("a plain date is never a day out", () => {
    vi.stubEnv("TZ", zone);
    expect(showDate("2026-01-01")).toBe("Jan 1, 2026");
    expect(showDate("2026-12-31")).toBe("Dec 31, 2026");
    vi.unstubAllEnvs();
  });
});

test("follow-ups", () => {
  expect(followUpState("2026-12-03", "2026-12-04")).toBe("Overdue");
  expect(followUpState("2026-12-04", "2026-12-04")).toBe("Today");
  expect(followUpState("2027-01-01", "2026-12-04")).toBe("Upcoming");
});
