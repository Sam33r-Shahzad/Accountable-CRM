import { cn } from "cn";
import { useState } from "react";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ActivityType, Entry } from "@/crm/api";
import { useSave } from "@/lib/api";
import { fromTimeInput, timeInput } from "@/lib/dates";

const TYPES: Record<ActivityType, string> = { note: "Note", call: "Call", email: "Email" };

/** Logs an activity on a contact or deal, or edits one. */
export function ActivityForm({
  activity,
  on,
  onClose,
}: {
  activity?: Entry;
  on: { contact_id: number } | { deal_id: number };
  onClose?: () => void;
}) {
  const save = useSave();
  const [type, setType] = useState<ActivityType>(activity?.type ?? "note");
  const [description, setDescription] = useState(activity?.description ?? "");
  // Only sent if it's changed. Otherwise a new activity happened at the moment it's saved.
  const [happened, setHappened] = useState<string>();
  const [followUp, setFollowUp] = useState(activity?.follow_up_date ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setSaving(true);
    setError("");
    const values = {
      type,
      description,
      follow_up_date: followUp || null,
      ...(happened && { happened_at: fromTimeInput(happened) }),
    };
    try {
      await (activity ? save("PATCH", `activities/${activity.id}`, values) : save("POST", "activities", { ...values, ...on }));
      setDescription("");
      setHappened(undefined);
      setFollowUp("");
      onClose?.();
    } catch (problem) {
      setError((problem as Error).message);
    }
    setSaving(false);
  }

  return (
    <form
      aria-label={activity ? "Edit activity" : "Log an activity"}
      onSubmit={(event) => {
        event.preventDefault();
        if (!saving) submit();
      }}
    >
      <div role="radiogroup" aria-label="Type" className="mb-3 inline-flex rounded-lg bg-page p-1">
        {Object.entries(TYPES).map(([value, name]) => (
          <label
            key={value}
            className={cn(
              "cursor-pointer rounded-md px-3 py-1 font-medium text-muted-foreground has-focus-visible:outline-2 has-focus-visible:outline-cerulean",
              type === value && "bg-white text-midnight",
            )}
          >
            <input type="radio" className="sr-only" checked={type === value} onChange={() => setType(value as ActivityType)} />
            {name}
          </label>
        ))}
      </div>
      <Textarea
        aria-label="Description"
        placeholder="What happened?"
        required
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <div className="mt-3 flex flex-wrap items-end gap-4">
        <Field label="When">
          {(id) => (
            <Input
              id={id}
              type="datetime-local"
              required
              className="w-56 font-mono text-[13px] md:text-[13px]"
              value={happened ?? timeInput(activity ? new Date(activity.at) : new Date())}
              onChange={(event) => setHappened(event.target.value)}
            />
          )}
        </Field>
        <Field label="Follow up on" hint="(optional)">
          {(id) => (
            <Input
              id={id}
              type="date"
              className="w-44 font-mono text-[13px] md:text-[13px]"
              value={followUp}
              onChange={(event) => setFollowUp(event.target.value)}
            />
          )}
        </Field>
        <div className="ml-auto flex gap-2">
          {onClose && (
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={saving}>
            {activity ? "Save" : "Log activity"}
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-3 font-medium text-coral-text">
          {error}
        </p>
      )}
    </form>
  );
}
