// Plain dates, such as a close date, are always text like "2026-12-04". They never become a Date in UTC,
// which would make them a day out in some time zones. Times, such as when a call happened, are in UTC.

const pad = (number: number) => String(number).padStart(2, "0");

function plainDate(time: Date) {
  return `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())}`;
}

/** The computer's own date. */
export const today = () => plainDate(new Date());

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12" or "2026-12-04" as "Dec". */
export const monthName = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1];

/** "2026-12-04" as "Dec 4, 2026". */
export const showDate = (date: string) => `${monthName(date)} ${Number(date.slice(8))}, ${date.slice(0, 4)}`;

/** The day a time falls on here, as "Dec 4, 2026". */
export const showDay = (time: string) => showDate(plainDate(new Date(time)));

/** A time as "2:05 PM". */
export const showTime = (time: string) => new Date(time).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** A time as a date and time field wants it, in this computer's time zone. */
export function timeInput(time: Date) {
  return `${plainDate(time)}T${pad(time.getHours())}:${pad(time.getMinutes())}`;
}

/** What a date and time field holds, as a time in UTC. */
export const fromTimeInput = (value: string) => new Date(value).toISOString();

export function followUpState(date: string, now = today()) {
  return date < now ? "Overdue" : date === now ? "Today" : "Upcoming";
}
