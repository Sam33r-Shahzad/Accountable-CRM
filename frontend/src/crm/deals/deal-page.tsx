import { useState } from "react";
import { useParams } from "react-router";
import { Details } from "@/components/details";
import { useLeave } from "@/components/leave";
import { Loaded } from "@/components/loaded";
import { BackLink, PageHead, Panel, RecordLink } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Timeline } from "@/crm/activities/timeline";
import { useDeal } from "@/crm/api";
import { DealForm } from "@/crm/deals/deal-form";
import { DeleteDeal } from "@/crm/deals/delete-deal";
import { LateBadge, StageBadge } from "@/crm/deals/stage-badge";
import { isClosed, isLate } from "@/crm/deals/stages";
import { showDate } from "@/lib/dates";
import { money } from "@/lib/money";
import { authorRows } from "@/lib/people";

export function DealPage() {
  const query = useDeal(useParams().id!);
  const leave = useLeave("/deals");
  const [open, setOpen] = useState<"edit" | "delete">();
  const close = () => setOpen(undefined);

  return (
    <>
      <BackLink to="/deals">Deals</BackLink>
      <Loaded query={query}>
        {(deal) => (
          <>
            <PageHead title={deal.name}>
              <Button variant="ghost" onClick={() => setOpen("delete")}>
                Delete
              </Button>
              <Button variant="secondary" className="bg-panel" onClick={() => setOpen("edit")}>
                Edit
              </Button>
            </PageHead>
            <div className="grid grid-cols-[320px_minmax(0,1fr)] items-start gap-5">
              <Panel title="Details">
                <Details
                  rows={{
                    Value: <span className="font-mono text-2xl font-semibold tracking-tight">{money(deal.value_cents)}</span>,
                    Stage: <StageBadge stage={deal.stage} />,
                    "Probability of close": <span className="font-mono text-[13px]">{deal.probability}%</span>,
                    [isClosed(deal.stage) ? "Close date" : "Expected close date"]: (
                      <span className="flex items-center gap-2 font-mono text-[13px]">
                        {showDate(deal.close_date)}
                        {isLate(deal) && <LateBadge />}
                      </span>
                    ),
                    Organization: deal.organization_id && (
                      <RecordLink to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</RecordLink>
                    ),
                    "Main contact": deal.contact_id && <RecordLink to={`/contacts/${deal.contact_id}`}>{deal.contact_name}</RecordLink>,
                    ...authorRows(deal),
                  }}
                />
              </Panel>
              <Timeline key={deal.id} entries={deal.timeline} on={{ deal_id: deal.id }} />
            </div>
            {open === "edit" && <DealForm deal={deal} onClose={close} />}
            {open === "delete" && <DeleteDeal deal={deal} onDeleted={leave} onClose={close} />}
          </>
        )}
      </Loaded>
    </>
  );
}
