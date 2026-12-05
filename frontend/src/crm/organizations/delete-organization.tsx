import { DeleteDialog } from "@/components/delete-dialog";
import type { Organization } from "@/crm/api";
import { useSave } from "@/lib/api";
import { plural } from "@/lib/money";

export function DeleteOrganization({
  organization,
  onDeleted,
  onClose,
}: {
  organization: Organization;
  onDeleted?: () => void;
  onClose: () => void;
}) {
  const save = useSave();
  const { contact_count, deal_count } = organization;
  return (
    <DeleteDialog
      name={organization.name}
      effects={`This keeps its ${plural(contact_count, "contact")} and ${plural(deal_count, "deal")}, with no organization.`}
      onDelete={() => save("DELETE", `organizations/${organization.id}`, undefined, onDeleted)}
      onClose={onClose}
    />
  );
}
