import { MessageCircle } from "lucide-react";
import type { Ref } from "react";

type Props = { open: boolean; onToggle: () => void; ref: Ref<HTMLButtonElement> };

export const PANEL_ID = "copilot-sidebar";

/** The round button at the bottom right of every signed-in screen (I1). */
export function CopilotButton({ open, onToggle, ref }: Props) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={open ? "Close Copilot" : "Open Copilot"}
      aria-expanded={open}
      aria-controls={PANEL_ID}
      onClick={onToggle}
      className="fixed right-6 bottom-6 z-31 grid size-12 place-items-center rounded-full bg-sea-green text-midnight shadow-(--shadow-lift) hover:brightness-95"
    >
      <MessageCircle size={22} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}
