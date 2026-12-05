import { RecordLink } from "@/components/page";
import type { Deal } from "@/crm/api";
import { LateBadge, StageBadge } from "@/crm/deals/stage-badge";
import { isLate } from "@/crm/deals/stages";
import { showDate } from "@/lib/dates";
import { money } from "@/lib/money";

/** The deals linked to an organization or a contact. */
export function DealList({ deals, empty }: { deals: Deal[]; empty: string }) {
  if (!deals.length) return <p className="text-muted-foreground">{empty}</p>;
  return (
    <ul>
      {deals.map((deal) => (
        <li key={deal.id} className="grid grid-cols-[1fr_120px_110px_160px] items-center gap-4 py-2">
          <RecordLink main to={`/deals/${deal.id}`}>
            {deal.name}
          </RecordLink>
          <span>
            <StageBadge stage={deal.stage} />
          </span>
          <span className="text-right font-mono text-[13px]">{money(deal.value_cents)}</span>
          <span className="flex items-center justify-end gap-2 font-mono text-[13px]">
            {isLate(deal) && <LateBadge />}
            {showDate(deal.close_date)}
          </span>
        </li>
      ))}
    </ul>
  );
}
