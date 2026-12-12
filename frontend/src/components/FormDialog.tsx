import { Dialog } from "radix-ui";
import { useRef, type FormEvent, type ReactNode } from "react";

type Props = {
  title: string;
  submitLabel: string;
  pending?: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onCloseFocus?: () => void;
  children: ReactNode;
};

export function FormDialog({ title, submitLabel, pending, onClose, onSubmit, onCloseFocus, children }: Props) {
  const saving = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.stopPropagation();
    event.preventDefault();
    if (saving.current) return;
    saving.current = true;
    try {
      await onSubmit(event);
    } finally {
      saving.current = false;
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 grid animate-fade-in place-items-center overflow-y-auto bg-veil p-6">
          <Dialog.Content
            aria-describedby={undefined}
            onCloseAutoFocus={
              onCloseFocus &&
              ((event) => {
                event.preventDefault();
                onCloseFocus();
              })
            }
            className="w-full max-w-[520px] rounded-panel bg-raised p-6 shadow-(--shadow-dialog)"
          >
            <Dialog.Title className="text-[20px] leading-7 font-semibold">{title}</Dialog.Title>
            <form noValidate onSubmit={submit} className="mt-4 flex flex-col gap-3.5">
              {children}
              <div className="mt-2 flex justify-end gap-2">
                <button type="button" className="btn btn-secondary" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={pending}>
                  {submitLabel}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
