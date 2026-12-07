import { useState } from "react";
import { useParams } from "react-router";
import { Details } from "@/components/details";
import { useLeave } from "@/components/leave";
import { Loaded } from "@/components/loaded";
import { BackLink, PageHead, Panel, RecordLink } from "@/components/page";
import { Button } from "@/components/ui/button";
import { useOrganization } from "@/crm/api";
import { StatusBadge } from "@/crm/contacts/status-badge";
import { DealList } from "@/crm/deals/deal-list";
import { DeleteOrganization } from "@/crm/organizations/delete-organization";
import { OrganizationForm } from "@/crm/organizations/organization-form";
import { Website } from "@/crm/organizations/website";
import { authorRows } from "@/lib/people";

export function OrganizationPage() {
  const query = useOrganization(useParams().id!);
  const leave = useLeave("/organizations");
  const [open, setOpen] = useState<"edit" | "delete">();
  const close = () => setOpen(undefined);

  return (
    <>
      <BackLink to="/organizations">Organizations</BackLink>
      <Loaded query={query}>
        {(organization) => (
          <>
            <PageHead title={organization.name}>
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
                    Industry: organization.industry,
                    Website: organization.website && <Website address={organization.website} />,
                    Notes: organization.notes,
                    ...authorRows(organization),
                  }}
                />
              </Panel>
              <div className="grid gap-5">
                <Panel title="Contacts">
                  {organization.contacts.length ? (
                    <ul>
                      {organization.contacts.map((contact) => (
                        <li key={contact.id} className="grid grid-cols-[1fr_1fr_88px] items-center gap-4 py-2">
                          <RecordLink main to={`/contacts/${contact.id}`}>
                            {contact.name}
                          </RecordLink>
                          <span className="text-muted-foreground">{contact.job_title}</span>
                          <span>
                            <StatusBadge status={contact.status} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground">No contacts here yet. Add a contact, or edit one, and choose this organization.</p>
                  )}
                </Panel>
                <Panel title="Deals">
                  <DealList deals={organization.deals} empty="No deals yet. Add a deal and choose this organization." />
                </Panel>
              </div>
            </div>
            {open === "edit" && <OrganizationForm organization={organization} onClose={close} />}
            {open === "delete" && <DeleteOrganization organization={organization} onDeleted={leave} onClose={close} />}
          </>
        )}
      </Loaded>
    </>
  );
}
