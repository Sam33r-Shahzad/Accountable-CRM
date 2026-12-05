import { Plus } from "lucide-react";
import { useState } from "react";
import { type Columns, DataTable } from "@/components/data-table";
import { Loaded } from "@/components/loaded";
import { PageHead, RecordLink } from "@/components/page";
import { Button } from "@/components/ui/button";
import { type Deal, useDeals } from "@/crm/api";
import { DealForm } from "@/crm/deals/deal-form";
import { DeleteDeal } from "@/crm/deals/delete-deal";
import { LateBadge, StageBadge } from "@/crm/deals/stage-badge";
import { isLate, STAGE_NAMES } from "@/crm/deals/stages";
import { showDate } from "@/lib/dates";
import { money } from "@/lib/money";

const columns: Columns<Deal> = [
  {
    id: "name",
    header: "Name",
    accessorFn: (deal) => deal.name,
    cell: ({ row: { original: deal } }) => (
      <RecordLink main to={`/deals/${deal.id}`}>
        {deal.name}
      </RecordLink>
    ),
  },
  {
    id: "organization",
    header: "Organization",
    accessorFn: (deal) => deal.organization_name ?? undefined,
    cell: ({ row: { original: deal } }) =>
      deal.organization_id && <RecordLink to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</RecordLink>,
  },
  {
    id: "contact",
    header: "Main contact",
    accessorFn: (deal) => deal.contact_name ?? undefined,
    cell: ({ row: { original: deal } }) =>
      deal.contact_id && <RecordLink to={`/contacts/${deal.contact_id}`}>{deal.contact_name}</RecordLink>,
  },
  {
    id: "stage",
    header: "Stage",
    accessorFn: (deal) => STAGE_NAMES.indexOf(deal.stage),
    cell: ({ row: { original: deal } }) => <StageBadge stage={deal.stage} />,
  },
  {
    id: "value",
    header: "Value",
    accessorFn: (deal) => deal.value_cents,
    meta: { number: true },
    cell: ({ row: { original: deal } }) => <span className="font-mono text-[13px]">{money(deal.value_cents)}</span>,
  },
  {
    id: "probability",
    header: "Probability",
    accessorFn: (deal) => deal.probability,
    meta: { number: true },
    cell: ({ row: { original: deal } }) => <span className="font-mono text-[13px]">{deal.probability}%</span>,
  },
  {
    id: "close",
    header: "Close date",
    accessorFn: (deal) => deal.close_date,
    meta: { number: true },
    cell: ({ row: { original: deal } }) => (
      <span className="inline-flex items-center gap-2 font-mono text-[13px] whitespace-nowrap">
        {isLate(deal) && <LateBadge />}
        {showDate(deal.close_date)}
      </span>
    ),
  },
];

const searchText = (deal: Deal) => [deal.name, deal.organization_name, deal.contact_name, deal.stage];

export function DealsPage() {
  const query = useDeals();
  const [editing, setEditing] = useState<Deal | "new">();
  const [deleting, setDeleting] = useState<Deal>();

  return (
    <>
      <PageHead title="Deals">
        <Button onClick={() => setEditing("new")}>
          <Plus /> Add deal
        </Button>
      </PageHead>
      <Loaded query={query}>
        {(deals) => (
          <DataTable
            rows={deals}
            columns={columns}
            searchText={searchText}
            kind="deals"
            defaultSort="stage"
            empty="No deals yet. Add one to start your pipeline."
            onEdit={setEditing}
            onDelete={setDeleting}
          />
        )}
      </Loaded>
      {editing && <DealForm deal={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)} />}
      {deleting && <DeleteDeal deal={deleting} onClose={() => setDeleting(undefined)} />}
    </>
  );
}
