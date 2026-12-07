import { flushSync } from "react-dom";
import { useNavigate } from "react-router";

export function useLeave(to: string) {
  const navigate = useNavigate();
  return () => flushSync(() => void navigate(to, { replace: true }));
}
