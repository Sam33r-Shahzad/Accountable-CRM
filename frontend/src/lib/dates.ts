const pad = (number: number) => String(number).padStart(2, "0");

function plainDate(time: Date) {
  return `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())}`;
}

export const today = () => plainDate(new Date());

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const monthName = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1];

export const showDate = (date: string) => `${monthName(date)} ${Number(date.slice(8))}, ${date.slice(0, 4)}`;

export const showDay = (time: string) => showDate(plainDate(new Date(time)));

export const showTime = (time: string) => new Date(time).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export function timeInput(time: Date) {
  return `${plainDate(time)}T${pad(time.getHours())}:${pad(time.getMinutes())}`;
}

export const fromTimeInput = (value: string) => new Date(value).toISOString();

export function followUpState(date: string, now = today()) {
  return date < now ? "Overdue" : date === now ? "Today" : "Upcoming";
}
