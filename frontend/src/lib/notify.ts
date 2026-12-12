import { useState } from "react";
import { toast, type ExternalToast } from "sonner";

import { currentSession } from "./session";

type Show = (message: string, options?: ExternalToast) => void;

export type Notify = { success: Show; error: Show };

export function useNotify(): Notify {
  const [notify] = useState(() => {
    const begunIn = currentSession();
    const whileGoing =
      (show: (...message: Parameters<Show>) => unknown): Show =>
      (...message) => {
        if (currentSession() === begunIn) show(...message);
      };
    return { success: whileGoing(toast.success), error: whileGoing(toast.error) };
  });
  return notify;
}

export function dropMessages() {
  toast.dismiss();
}
