import { flushSync } from "react-dom";
import { useNavigate } from "react-router";

/** Leaves a record's page at once after deleting it, so the page doesn't try to load it again. */
export function useLeave(to: string) {
  const navigate = useNavigate();
  return () => flushSync(() => void navigate(to, { replace: true }));
}
