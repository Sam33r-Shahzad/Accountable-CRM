import { useCallback, useEffect, useRef, useState } from "react";

import { CopilotButton, PANEL_ID } from "./CopilotButton";
import { CopilotPanel } from "./CopilotPanel";
import { useCopilotStatus } from "./queries";
import { useConversation } from "./useConversation";

/** The Copilot's button and sidebar, which the Shell draws after its top bar on every signed-in screen (I1 to I3). */
export function Copilot() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const button = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const status = useCopilotStatus();
  const conversation = useConversation();
  const opened = useRef(false);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (open) (box.current ?? document.getElementById(PANEL_ID))?.focus();
    else if (opened.current) button.current?.focus();
    opened.current = open;
  }, [open, status.data]);

  return (
    <>
      <CopilotButton ref={button} open={open} onToggle={() => setOpen(!open)} />
      <CopilotPanel
        open={open}
        onClose={close}
        available={status.data?.available}
        statusFailure={
          status.isError ? { message: status.error.message, retry: () => void status.refetch() } : undefined
        }
        conversation={conversation}
        text={text}
        onText={setText}
        boxRef={box}
      />
    </>
  );
}
