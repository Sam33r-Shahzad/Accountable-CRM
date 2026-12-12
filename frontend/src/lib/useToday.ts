import { useSyncExternalStore } from "react";

import { todayIso } from "./dates";

const CHECK_MS = 60_000;

function subscribe(check: () => void) {
  const timer = setInterval(check, CHECK_MS);
  window.addEventListener("focus", check);
  document.addEventListener("visibilitychange", check);
  return () => {
    clearInterval(timer);
    window.removeEventListener("focus", check);
    document.removeEventListener("visibilitychange", check);
  };
}

export function useToday(): string {
  return useSyncExternalStore(subscribe, todayIso);
}
