import { AlertDialog } from "radix-ui";
import { useRef, type ReactNode } from "react";

type Props = {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  tone: "primary" | "danger";
  refused?: boolean;
  disabled?: boolean;
  onConfirm: () => Promise<void>;
  onClose: () => void;
};

export function Confirm({ title, message, confirmLabel, tone, refused, disabled, onConfirm, onClose }: Props) {
  const confirming = useRef(false);

  async function confirm() {
    if (confirming.current) return;
    confirming.current = true;
    try {
      await onConfirm();
    } finally {
      confirming.current = false;
    }
  }

  return (
    <AlertDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 grid animate-fade-in place-items-center bg-veil p-6">
          <AlertDialog.Content className="w-full max-w-[460px] rounded-panel bg-raised p-6 shadow-(--shadow-dialog)">
            <AlertDialog.Title className="line-clamp-2 text-[20px] leading-7 font-semibold break-words">
              {title}
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-2 min-h-10">{message}</AlertDialog.Description>
            <div className="mt-5 flex justify-end gap-2">
              <AlertDialog.Cancel className="btn btn-secondary">{refused ? "Close" : "Cancel"}</AlertDialog.Cancel>
              {!refused && (
                <button
                  type="button"
                  className={`btn ${tone === "danger" ? "btn-danger" : "btn-primary"}`}
                  disabled={disabled}
                  onClick={confirm}
                >
                  {confirmLabel}
                </button>
              )}
            </div>
          </AlertDialog.Content>
        </AlertDialog.Overlay>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
