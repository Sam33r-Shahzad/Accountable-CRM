import { Plus } from "lucide-react";
import { useCallback, useState } from "react";
import { type Columns, DataTable, useTableAddress } from "@/components/data-table";
import { Loaded } from "@/components/loaded";
import { PageHead, RecordLink } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { type Contact, useContacts } from "@/crm/api";
import { ContactForm } from "@/crm/contacts/contact-form";
import { DeleteContact } from "@/crm/contacts/delete-contact";
import { StatusBadge, STATUSES } from "@/crm/contacts/status-badge";

const columns: Columns<Contact> = [
  {
    id: "name",
    header: "Name",
    accessorFn: (contact) => contact.name,
    cell: ({ row: { original } }) => (
      <RecordLink main to={`/contacts/${original.id}`}>
        {original.name}
      </RecordLink>
    ),
  },
  {
    id: "organization",
    header: "Organization",
    accessorFn: (contact) => contact.organization_name ?? undefined,
    cell: ({ row: { original } }) =>
      original.organization_id && <RecordLink to={`/organizations/${original.organization_id}`}>{original.organization_name}</RecordLink>,
  },
  { id: "title", header: "Job title", accessorFn: (contact) => contact.job_title || undefined },
  {
    id: "email",
    header: "Email",
    accessorFn: (contact) => contact.email || undefined,
    cell: ({ row: { original } }) => <span className="wrap-anywhere">{original.email}</span>,
  },
  {
    id: "phone",
    header: "Phone",
    accessorFn: (contact) => contact.phone || undefined,
    cell: ({ row: { original } }) => <span className="font-mono text-[13px] whitespace-nowrap">{original.phone}</span>,
  },
  {
    id: "status",
    header: "Status",
    accessorFn: (contact) => Object.keys(STATUSES).indexOf(contact.status),
    cell: ({ row: { original } }) => <StatusBadge status={original.status} />,
  },
];

const searchText = (contact: Contact) => [contact.name, contact.organization_name, contact.job_title, contact.email, contact.phone];

export function ContactsPage() {
  const query = useContacts();
  const address = useTableAddress();
  const status = address.get("status");
  const keep = useCallback((contact: Contact) => !status || contact.status === status, [status]);
  const [editing, setEditing] = useState<Contact | "new">();
  const [deleting, setDeleting] = useState<Contact>();

  return (
    <>
      <PageHead title="Contacts">
        <Button onClick={() => setEditing("new")}>
          <Plus /> Add contact
        </Button>
      </PageHead>
      <Loaded query={query}>
        {(contacts) => (
          <DataTable
            rows={contacts}
            columns={columns}
            searchText={searchText}
            kind="contacts"
            filter={{
              keep,
              control: (
                <Select value={status || "all"} onValueChange={(next) => address.set("status", next === "all" ? "" : next)}>
                  <SelectTrigger aria-label="Status" className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectItem value="all">All statuses</SelectItem>
                    {Object.entries(STATUSES).map(([value, { name }]) => (
                      <SelectItem key={value} value={value}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ),
            }}
            empty="No contacts yet. Add the first person you deal with."
            onEdit={setEditing}
            onDelete={setDeleting}
          />
        )}
      </Loaded>
      {editing && <ContactForm contact={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)} />}
      {deleting && <DeleteContact contact={deleting} onClose={() => setDeleting(undefined)} />}
    </>
  );
}
