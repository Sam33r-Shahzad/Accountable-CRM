import { useState } from "react";
import { Field } from "@/components/field";
import { SidePanel } from "@/components/side-panel";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Organization } from "@/crm/api";
import { useSave } from "@/lib/api";

export function OrganizationForm({ organization, onClose }: { organization?: Organization; onClose: () => void }) {
  const save = useSave();
  const [name, setName] = useState(organization?.name ?? "");
  const [industry, setIndustry] = useState(organization?.industry ?? "");
  const [website, setWebsite] = useState(organization?.website ?? "");
  const [notes, setNotes] = useState(organization?.notes ?? "");

  const values = { name, industry, website, notes };
  const submit = () => (organization ? save("PATCH", `organizations/${organization.id}`, values) : save("POST", "organizations", values));

  return (
    <SidePanel title={organization ? "Edit organization" : "Add organization"} onSave={submit} onClose={onClose}>
      <Field label="Name">{(id) => <Input id={id} required value={name} onChange={(event) => setName(event.target.value)} />}</Field>
      <Field label="Industry" hint="(optional)">
        {(id) => <Input id={id} value={industry} onChange={(event) => setIndustry(event.target.value)} />}
      </Field>
      <Field label="Website" hint="(optional)">
        {(id) => <Input id={id} placeholder="https://" value={website} onChange={(event) => setWebsite(event.target.value)} />}
      </Field>
      <Field label="Notes" hint="(optional)">
        {(id) => <Textarea id={id} rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} />}
      </Field>
    </SidePanel>
  );
}
