import { cn } from "cn";
import type { Status } from "@/crm/api";

export const STATUSES: Record<Status, { name: string; color: string }> = {
  lead: { name: "Lead", color: "bg-marigold" },
  qualified: { name: "Qualified", color: "bg-coral" },
  customer: { name: "Customer", color: "bg-sea-green" },
};

export const StatusBadge = ({ status }: { status: Status }) => (
  <span className={cn("rounded-md px-2 py-0.5 text-xs font-semibold text-midnight", STATUSES[status].color)}>{STATUSES[status].name}</span>
);
