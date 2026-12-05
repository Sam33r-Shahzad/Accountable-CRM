import { DeleteDialog } from "@/components/delete-dialog";
import type { Deal } from "@/crm/api";
import { useSave } from "@/lib/api";
import { plural } from "@/lib/money";

export function DeleteDeal({ deal, onDeleted, onClose }: { deal: Deal; onDeleted?: () => void; onClose: () => void }) {
  const save = useSave();
  return (
    <DeleteDialog
      name={deal.name}
      effects={
        `This also deletes its ${plural(deal.activity_count, "activity")} and ${plural(deal.stage_change_count, "stage change")}. ` +
        "Its organization and contact are kept."
      }
      onDelete={() => save("DELETE", `deals/${deal.id}`, undefined, onDeleted)}
      onClose={onClose}
    />
  );
}
