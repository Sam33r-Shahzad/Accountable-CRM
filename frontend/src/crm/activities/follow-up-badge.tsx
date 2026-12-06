import { cn } from "cn";
import { followUpState } from "@/lib/dates";

const COLORS = {
  Overdue: "bg-late-tint text-raspberry-text",
  Today: "bg-today-tint text-cerulean-text",
  Upcoming: "bg-page text-muted-foreground",
};

export function FollowUpBadge({ date }: { date: string }) {
  const state = followUpState(date);
  return <span className={cn("rounded-md px-2 text-xs leading-5 font-semibold", COLORS[state])}>{state}</span>;
}
