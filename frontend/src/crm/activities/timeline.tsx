import { Pencil, Trash2 } from "lucide-react";
import { startTransition, useOptimistic, useState } from "react";
import { toast } from "sonner";
import { Checkbox } from "@/components/checkbox";
import { DeleteDialog } from "@/components/delete-dialog";
import { Panel, RecordLink } from "@/components/page";
import { Button } from "@/components/ui/button";
import { ActivityForm } from "@/crm/activities/activity-form";
import { EntryIcon } from "@/crm/activities/entry-icon";
import { FollowUpBadge } from "@/crm/activities/follow-up-badge";
import type { Entry } from "@/crm/api";
import { useSave } from "@/lib/api";
import { showDate, showDay, showTime } from "@/lib/dates";
import { shownBy } from "@/lib/people";

function FollowUp({ entry, date }: { entry: Entry; date: string }) {
  const save = useSave();
  // Ticks at once, and goes back if saving fails.
  const [done, showDone] = useOptimistic(entry.done);

  const setDone = (done: boolean) =>
    startTransition(async () => {
      showDone(done);
      await save("PATCH", `activities/${entry.id}`, { done }).catch((problem) => toast.error(problem.message));
    });

  return (
    <div className="mt-2 flex items-center gap-3">
      <span className="text-muted-foreground">
        Follow up <span className="font-mono text-[13px]">{showDate(date)}</span>
      </span>
      {!done && <FollowUpBadge date={date} />}
      <label className="flex cursor-pointer items-center gap-2">
        <Checkbox checked={done} onChange={(event) => setDone(event.target.checked)} />
        Done
      </label>
    </div>
  );
}

/** Everything that has happened with a contact or deal, newest first, with a form for adding to it. */
export function Timeline({ entries, on }: { entries: Entry[]; on: { contact_id: number } | { deal_id: number } }) {
  const save = useSave();
  const [editing, setEditing] = useState<number>();
  const [deleting, setDeleting] = useState<Entry>();
  // On a contact's timeline, entries from their deals say which deal.
  const showDeal = "contact_id" in on;

  return (
    <Panel title="Timeline">
      <ActivityForm on={on} />
      <ul aria-label="Timeline" className="mt-6 grid grid-cols-1 gap-5">
        {entries.map((entry) => (
          <li key={`${entry.kind} ${entry.id}`} className="flex gap-3">
            <EntryIcon entry={entry} />
            {entry.kind === "activity" && entry.id === editing ? (
              <div className="min-w-0 flex-1">
                <ActivityForm activity={entry} on={on} onClose={() => setEditing(undefined)} />
              </div>
            ) : (
              <>
                <div className="min-w-0 flex-1 pt-1">
                  <p className="wrap-anywhere whitespace-pre-line">{entry.description}</p>
                  <p className="text-[13px] text-muted-foreground">{shownBy(entry.by_name)}</p>
                  {showDeal && entry.deal_id && <RecordLink to={`/deals/${entry.deal_id}`}>{entry.deal_name}</RecordLink>}
                  {entry.follow_up_date && <FollowUp entry={entry} date={entry.follow_up_date} />}
                </div>
                {entry.kind === "activity" && (
                  <div className="text-muted-foreground">
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${entry.description}`} onClick={() => setEditing(entry.id)}>
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Delete ${entry.description}`} onClick={() => setDeleting(entry)}>
                      <Trash2 />
                    </Button>
                  </div>
                )}
                <time dateTime={entry.at} className="w-24 pt-1 text-right font-mono text-xs leading-5 text-muted-foreground">
                  {showDay(entry.at)}
                  <br />
                  {showTime(entry.at)}
                </time>
              </>
            )}
          </li>
        ))}
        {!entries.length && <li className="text-muted-foreground">Nothing yet. Log a note, call or email above.</li>}
      </ul>
      {deleting && (
        <DeleteDialog
          name="this activity"
          effects={deleting.follow_up_date && !deleting.done ? "Its follow-up is deleted too." : "Nothing else is affected."}
          onDelete={() => save("DELETE", `activities/${deleting.id}`)}
          onClose={() => setDeleting(undefined)}
        />
      )}
    </Panel>
  );
}
