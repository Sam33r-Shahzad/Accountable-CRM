import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import type { Deal, Stage } from "@/crm/api";
import { moveDeal } from "@/crm/pipeline/board";
import { request } from "@/lib/api";

/**
 * Shows each move at once, and saves them one at a time in the order they were made.
 * The board shows what the server has only after the last one, so cards don't jump in between.
 */
export function useMoves(saved: Deal[]) {
  const client = useQueryClient();
  const [unsaved, setUnsaved] = useState<Deal[]>();
  const queue = useRef(Promise.resolve());
  const waiting = useRef(0);
  const deals = unsaved ?? saved;

  async function save(deal: Deal, stage: Stage, place: number) {
    try {
      const latest = await request<Deal[]>("POST", `deals/${deal.id}/move`, { stage, place });
      await client.cancelQueries({ queryKey: ["deals"] });
      client.setQueryData(["deals"], latest);
    } catch (problem) {
      toast.error(`${deal.name} couldn't be moved, so it's back where it was. ${(problem as Error).message}`);
    }
    waiting.current -= 1;
    if (waiting.current === 0) {
      setUnsaved(undefined);
      client.invalidateQueries({ predicate: (query) => query.queryKey[0] !== "deals" || query.queryKey.length > 1 });
    }
  }

  function move(deal: Deal, stage: Stage, place: number) {
    setUnsaved(moveDeal(deals, deal.id, stage, place));
    waiting.current += 1;
    queue.current = queue.current.then(() => save(deal, stage, place));
  }

  return { deals, move };
}
