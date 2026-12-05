import { DeleteDialog } from "@/components/delete-dialog";
import type { Contact } from "@/crm/api";
import { useSave } from "@/lib/api";
import { plural } from "@/lib/money";

export function DeleteContact({ contact, onDeleted, onClose }: { contact: Contact; onDeleted?: () => void; onClose: () => void }) {
  const save = useSave();
  return (
    <DeleteDialog
      name={contact.name}
      effects={
        `This also deletes the ${plural(contact.activity_count, "activity")} logged on them. ` +
        `It keeps their ${plural(contact.deal_count, "deal")}, with no main contact.`
      }
      onDelete={() => save("DELETE", `contacts/${contact.id}`, undefined, onDeleted)}
      onClose={onClose}
    />
  );
}
