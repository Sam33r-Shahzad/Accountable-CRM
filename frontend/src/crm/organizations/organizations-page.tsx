import { Plus } from "lucide-react";
import { useState } from "react";
import { type Columns, DataTable } from "@/components/data-table";
import { Loaded } from "@/components/loaded";
import { PageHead, RecordLink } from "@/components/page";
import { Button } from "@/components/ui/button";
import { type Organization, useOrganizations } from "@/crm/api";
import { DeleteOrganization } from "@/crm/organizations/delete-organization";
import { OrganizationForm } from "@/crm/organizations/organization-form";
import { Website } from "@/crm/organizations/website";

const columns: Columns<Organization> = [
  {
    id: "name",
    header: "Name",
    accessorFn: (organization) => organization.name,
    cell: ({ row: { original } }) => (
      <RecordLink main to={`/organizations/${original.id}`}>
        {original.name}
      </RecordLink>
    ),
  },
  { id: "industry", header: "Industry", accessorFn: (organization) => organization.industry || undefined },
  {
    id: "website",
    header: "Website",
    accessorFn: (organization) => organization.website || undefined,
    cell: ({ row: { original } }) => <Website address={original.website} />,
  },
  {
    id: "contacts",
    header: "Contacts",
    accessorFn: (organization) => organization.contact_count,
    meta: { number: true },
    cell: ({ row: { original } }) => <span className="font-mono text-[13px]">{original.contact_count}</span>,
  },
  {
    id: "deals",
    header: "Open deals",
    accessorFn: (organization) => organization.open_deal_count,
    meta: { number: true },
    cell: ({ row: { original } }) => <span className="font-mono text-[13px]">{original.open_deal_count}</span>,
  },
];

const searchText = (organization: Organization) => [organization.name, organization.industry, organization.website];

export function OrganizationsPage() {
  const query = useOrganizations();
  const [editing, setEditing] = useState<Organization | "new">();
  const [deleting, setDeleting] = useState<Organization>();

  return (
    <>
      <PageHead title="Organizations">
        <Button onClick={() => setEditing("new")}>
          <Plus /> Add organization
        </Button>
      </PageHead>
      <Loaded query={query}>
        {(organizations) => (
          <DataTable
            rows={organizations}
            columns={columns}
            searchText={searchText}
            kind="organizations"
            empty="No organizations yet. Add the first company you do business with."
            onEdit={setEditing}
            onDelete={setDeleting}
          />
        )}
      </Loaded>
      {editing && <OrganizationForm organization={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)} />}
      {deleting && <DeleteOrganization organization={deleting} onClose={() => setDeleting(undefined)} />}
    </>
  );
}
