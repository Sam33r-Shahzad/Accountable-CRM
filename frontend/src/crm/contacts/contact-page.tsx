import { useState } from "react";
import { useParams } from "react-router";
import { Details } from "@/components/details";
import { useLeave } from "@/components/leave";
import { Loaded } from "@/components/loaded";
import { BackLink, PageHead, Panel, RecordLink } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Timeline } from "@/crm/activities/timeline";
import { useContact } from "@/crm/api";
import { ContactForm } from "@/crm/contacts/contact-form";
import { DeleteContact } from "@/crm/contacts/delete-contact";
import { StatusBadge } from "@/crm/contacts/status-badge";
import { DealList } from "@/crm/deals/deal-list";
import { authorRows } from "@/lib/people";

export function ContactPage() {
  const query = useContact(useParams().id!);
  const leave = useLeave("/contacts");
  const [open, setOpen] = useState<"edit" | "delete">();
  const close = () => setOpen(undefined);

  return (
    <>
      <BackLink to="/contacts">Contacts</BackLink>
      <Loaded query={query}>
        {(contact) => (
          <>
            <PageHead title={contact.name}>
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
                    Status: <StatusBadge status={contact.status} />,
                    Organization: contact.organization_id && (
                      <RecordLink to={`/organizations/${contact.organization_id}`}>{contact.organization_name}</RecordLink>
                    ),
                    "Job title": contact.job_title,
                    Email: contact.email && (
                      <a href={`mailto:${contact.email}`} className="text-cerulean-text hover:underline">
                        {contact.email}
                      </a>
                    ),
                    Phone: contact.phone && <span className="font-mono text-[13px]">{contact.phone}</span>,
                    ...authorRows(contact),
                  }}
                />
              </Panel>
              <div className="grid gap-5">
                <Timeline key={contact.id} entries={contact.timeline} on={{ contact_id: contact.id }} />
                <Panel title="Deals">
                  <DealList deals={contact.deals} empty="No deals yet. Add a deal and choose this contact." />
                </Panel>
              </div>
            </div>
            {open === "edit" && <ContactForm contact={contact} onClose={close} />}
            {open === "delete" && <DeleteContact contact={contact} onDeleted={leave} onClose={close} />}
          </>
        )}
      </Loaded>
    </>
  );
}
