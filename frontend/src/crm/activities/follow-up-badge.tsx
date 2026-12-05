import { cn } from "cn";
import { followUpState } from "@/lib/dates";

const COLORS = {
  Overdue: "bg-[#fde8ed] text-raspberry-text",
  Today: "bg-[#e0f0f5] text-cerulean-text",
  Upcoming: "bg-page text-muted-foreground",
};

export function FollowUpBadge({ date }: { date: string }) {
  const state = followUpState(date);
  return <span className={cn("rounded-md px-2 text-xs leading-5 font-semibold", COLORS[state])}>{state}</span>;
}
