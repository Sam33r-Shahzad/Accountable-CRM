import { useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/** Asks before deleting, and says what happens to the linked records. */
export function DeleteDialog({
  name,
  effects,
  onDelete,
  onClose,
}: {
  name: string;
  effects: string;
  onDelete: () => Promise<void>;
  onClose: () => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setDeleting(true);
    try {
      await onDelete();
      onClose();
    } catch (problem) {
      setError((problem as Error).message);
      setDeleting(false);
    }
  }

  return (
    <AlertDialog open onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="wrap-anywhere">Delete {name}?</AlertDialogTitle>
          <AlertDialogDescription>{effects} This can't be undone.</AlertDialogDescription>
          {error && (
            <p role="alert" className="font-medium text-coral-text">
              {error}
            </p>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel variant="secondary">Cancel</AlertDialogCancel>
          <Button variant="destructive" onClick={confirm} disabled={deleting}>
            Delete
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
