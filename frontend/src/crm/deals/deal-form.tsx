import { useState } from "react";
import { Field } from "@/components/field";
import { RecordPicker } from "@/components/record-picker";
import { SidePanel } from "@/components/side-panel";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { type Deal, type Stage, useContacts, useOrganizations } from "@/crm/api";
import { StageBadge } from "@/crm/deals/stage-badge";
import { isClosed, STAGE_NAMES, STAGES } from "@/crm/deals/stages";
import { useSave } from "@/lib/api";
import { today } from "@/lib/dates";
import { moneyInput, parseMoney } from "@/lib/money";

/** Adds a deal, or edits one. A new deal can start with some values, such as its stage. */
export function DealForm({ deal, start, onClose }: { deal?: Deal; start?: Partial<Deal>; onClose: () => void }) {
  const save = useSave();
  const organizations = useOrganizations().data ?? [];
  const contacts = useContacts().data ?? [];
  const from = { name: "", stage: "New" as Stage, organization_id: null, contact_id: null, ...start, ...deal };

  const [name, setName] = useState(from.name);
  const [value, setValue] = useState(deal ? moneyInput(deal.value_cents) : "");
  const [stage, setStage] = useState(from.stage);
  const [probability, setProbability] = useState(String(deal?.probability ?? STAGES[from.stage].probability));
  const [closeDate, setCloseDate] = useState(deal?.close_date ?? (isClosed(from.stage) ? today() : ""));
  // What the close date goes back to if the deal is open again.
  const [expectedDate, setExpectedDate] = useState(deal?.expected_close_date ?? "");
  const [organizationId, setOrganizationId] = useState<number | null>(from.organization_id);
  const [contactId, setContactId] = useState<number | null>(from.contact_id);

  /** Shows what the new stage will set, so it can be changed before saving. */
  function chooseStage(next: Stage) {
    if (next === stage) return;
    const unchanged = deal?.stage === next;
    setStage(next);
    setProbability(String(unchanged ? deal.probability : STAGES[next].probability));
    if (isClosed(next)) setCloseDate(unchanged ? deal.close_date : today());
    else if (isClosed(stage)) setCloseDate(expectedDate);
  }

  function changeCloseDate(date: string) {
    setCloseDate(date);
    if (!isClosed(stage)) setExpectedDate(date);
  }

  function chooseContact(id: number | null) {
    setContactId(id);
    setOrganizationId(organizationId ?? contacts.find((contact) => contact.id === id)?.organization_id ?? null);
  }

  async function submit() {
    const value_cents = parseMoney(value);
    if (value_cents === undefined) throw new Error("Value must be an amount in US dollars, such as 12,500.");
    const values = {
      name,
      value_cents,
      stage,
      probability: Number(probability),
      close_date: closeDate,
      organization_id: organizationId,
      contact_id: contactId,
    };
    await (deal ? save("PATCH", `deals/${deal.id}`, values) : save("POST", "deals", values));
  }

  return (
    <SidePanel title={deal ? "Edit deal" : "Add deal"} onSave={submit} onClose={onClose}>
      <Field label="Name">{(id) => <Input id={id} required value={name} onChange={(event) => setName(event.target.value)} />}</Field>
      <Field label="Value" hint="in US dollars">
        {(id) => (
          <Input
            id={id}
            required
            inputMode="decimal"
            placeholder="12,500"
            className="font-mono"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Stage">
          {(id) => (
            <Select value={stage} onValueChange={(next) => chooseStage(next as Stage)}>
              <SelectTrigger id={id} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {STAGE_NAMES.map((name) => (
                  <SelectItem key={name} value={name}>
                    <StageBadge stage={name} />
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
        <Field label="Probability" hint="%">
          {(id) => (
            <Input
              id={id}
              type="number"
              required
              min={0}
              max={100}
              className="font-mono"
              disabled={isClosed(stage)}
              value={probability}
              onChange={(event) => setProbability(event.target.value)}
            />
          )}
        </Field>
      </div>
      <Field label={isClosed(stage) ? "Close date" : "Expected close date"}>
        {(id) => (
          <Input
            id={id}
            type="date"
            required
            max={isClosed(stage) ? today() : "9999-12-31"}
            className="font-mono"
            value={closeDate}
            onChange={(event) => changeCloseDate(event.target.value)}
          />
        )}
      </Field>
      <Field label="Main contact" hint="(optional)">
        {(id) => (
          <RecordPicker
            id={id}
            options={contacts.map(({ id, name, organization_name }) => ({ id, name, detail: organization_name }))}
            value={contactId}
            onChange={chooseContact}
          />
        )}
      </Field>
      <Field label="Organization" hint="(optional)">
        {(id) => <RecordPicker id={id} options={organizations} value={organizationId} onChange={setOrganizationId} />}
      </Field>
    </SidePanel>
  );
}
