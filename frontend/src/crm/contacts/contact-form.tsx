import { useState } from "react";
import { Field } from "@/components/field";
import { RecordPicker } from "@/components/record-picker";
import { SidePanel } from "@/components/side-panel";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { type Contact, type Status, useOrganizations } from "@/crm/api";
import { STATUSES } from "@/crm/contacts/status-badge";
import { useSave } from "@/lib/api";

export function ContactForm({ contact, onClose }: { contact?: Contact; onClose: () => void }) {
  const save = useSave();
  const organizations = useOrganizations().data ?? [];
  const [name, setName] = useState(contact?.name ?? "");
  const [status, setStatus] = useState<Status>(contact?.status ?? "lead");
  const [organizationId, setOrganizationId] = useState(contact?.organization_id ?? null);
  const [jobTitle, setJobTitle] = useState(contact?.job_title ?? "");
  const [email, setEmail] = useState(contact?.email ?? "");
  const [phone, setPhone] = useState(contact?.phone ?? "");

  const values = { name, status, organization_id: organizationId, job_title: jobTitle, email, phone };
  const submit = () => (contact ? save("PATCH", `contacts/${contact.id}`, values) : save("POST", "contacts", values));

  return (
    <SidePanel title={contact ? "Edit contact" : "Add contact"} onSave={submit} onClose={onClose}>
      <Field label="Name">{(id) => <Input id={id} required value={name} onChange={(event) => setName(event.target.value)} />}</Field>
      <Field label="Status">
        {(id) => (
          <Select value={status} onValueChange={(next) => setStatus(next as Status)}>
            <SelectTrigger id={id} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              {Object.entries(STATUSES).map(([value, { name }]) => (
                <SelectItem key={value} value={value}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Field>
      <Field label="Organization" hint="(optional)">
        {(id) => <RecordPicker id={id} options={organizations} value={organizationId} onChange={setOrganizationId} />}
      </Field>
      <Field label="Job title" hint="(optional)">
        {(id) => <Input id={id} value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} />}
      </Field>
      <Field label="Email" hint="(optional)">
        {(id) => <Input id={id} type="email" value={email} onChange={(event) => setEmail(event.target.value)} />}
      </Field>
      <Field label="Phone" hint="(optional)">
        {(id) => <Input id={id} type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />}
      </Field>
    </SidePanel>
  );
}
