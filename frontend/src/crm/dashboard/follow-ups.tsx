import { startTransition, useOptimistic } from "react";
import { toast } from "sonner";
import { Checkbox } from "@/components/checkbox";
import { Panel } from "@/components/page";
import { FollowUpBadge } from "@/crm/activities/follow-up-badge";
import { SubjectLink } from "@/crm/activities/subject-link";
import type { FollowUp } from "@/crm/api";
import { useSave } from "@/lib/api";
import { showDate } from "@/lib/dates";

export function FollowUps({ followUps }: { followUps: FollowUp[] }) {
  const save = useSave();
  // A ticked follow-up goes at once, and comes back if saving fails.
  const [shown, hide] = useOptimistic(followUps, (list, id: number) => list.filter((followUp) => followUp.id !== id));

  const setDone = (id: number, done: boolean) => save("PATCH", `activities/${id}`, { done });
  const explain = (problem: Error) => void toast.error(problem.message);

  const tick = (id: number) =>
    startTransition(async () => {
      hide(id);
      try {
        await setDone(id, true);
        toast("Follow-up marked done", {
          duration: 8000,
          action: { label: "Undo", onClick: () => setDone(id, false).catch(explain) },
        });
      } catch (problem) {
        explain(problem as Error);
      }
    });

  return (
    <Panel title="Follow-ups">
      {shown.length ? (
        <ul aria-label="Follow-ups" className="-mx-2 max-h-[560px] overflow-y-auto px-2">
          {shown.map((followUp) => (
            <li key={followUp.id} className="flex items-start gap-3 py-2.5">
              <Checkbox checked={false} aria-label={`Mark done: ${followUp.description}`} onChange={() => tick(followUp.id)} />
              <div className="min-w-0 flex-1">
                <p className="font-medium wrap-anywhere">{followUp.description}</p>
                <SubjectLink on={followUp} />
              </div>
              <div className="flex flex-col items-end">
                <FollowUpBadge date={followUp.follow_up_date} />
                <span className="font-mono text-xs leading-5 text-muted-foreground">{showDate(followUp.follow_up_date)}</span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">
          No follow-ups left. To add one, log an activity on a contact or deal and give it a follow-up date.
        </p>
      )}
    </Panel>
  );
}
