import { ArrowRight, FileText, Mail, Phone } from "lucide-react";
import type { Entry } from "@/crm/api";
import { STAGES } from "@/crm/deals/stages";

const ICONS = { note: FileText, call: Phone, email: Mail };

/** What kind of activity it was, or the color of the stage a deal moved to. */
export function EntryIcon({ entry }: { entry: Entry }) {
  const Icon = entry.type ? ICONS[entry.type] : ArrowRight;
  const stage = entry.to_stage;
  // On a stage's fill the icon is a brand color, the same in both modes.
  const white = stage === "Won" || stage === "Negotiation";
  return (
    <span
      className="grid size-7 shrink-0 place-items-center rounded-lg bg-page"
      style={stage && { background: STAGES[stage].color, color: white ? "#fff" : "var(--color-midnight)" }}
    >
      <Icon className="size-[15px]" strokeWidth={1.8} aria-hidden />
      {entry.type && <span className="sr-only">{entry.type}</span>}
    </span>
  );
}
