import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

/** A form in a panel over the page. If saving fails, it stays open and keeps what was typed. */
export function SidePanel({
  title,
  onSave,
  onClose,
  children,
}: {
  title: string;
  onSave: () => Promise<void>;
  onClose: () => void;
  children: ReactNode;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setSaving(true);
    setError("");
    try {
      await onSave();
      onClose();
    } catch (problem) {
      setError((problem as Error).message);
      setSaving(false);
    }
  }

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent
        className="w-full gap-0 sm:max-w-md"
        aria-describedby={undefined}
        // A stray click outside mustn't lose what was typed.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            if (!saving) save();
          }}
        >
          <SheetTitle className="px-6 pt-6 pb-4 text-xl">{title}</SheetTitle>
          <div className="grid flex-1 content-start gap-4 overflow-y-auto px-6 py-1">{children}</div>
          <div className="px-6 py-5">
            {error && (
              <p role="alert" className="mb-4 rounded-lg bg-page px-3 py-2 font-medium text-coral-text">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                Save
              </Button>
            </div>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
