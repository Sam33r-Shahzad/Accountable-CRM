import { Confirm } from "./Confirm";

type Props = {
  title: string;
  message: string | null;
  checkFailed?: boolean;
  confirmLabel: string;
  refused?: boolean;
  pending?: boolean;
  onConfirm: () => Promise<void>;
  onClose: () => void;
};

const CHECK_FAILED = "Couldn't check what's linked, so this can't be deleted right now.";

export function ConfirmDelete({ message, checkFailed, pending, ...props }: Props) {
  return (
    <Confirm
      {...props}
      tone="danger"
      message={message ?? (checkFailed ? CHECK_FAILED : "Checking what's linked…")}
      disabled={pending || message === null}
    />
  );
}
