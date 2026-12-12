import { useLayoutEffect, useRef } from "react";
import { useSearchParams } from "react-router";

export type AddressChange = (next: URLSearchParams) => void;

export function useAddress() {
  const [params, setParams] = useSearchParams();
  const latest = useRef(params);
  const sent = useRef(new Set<string>());

  useLayoutEffect(() => {
    const text = params.toString();
    if (sent.current.has(text)) {
      if (text === latest.current.toString()) sent.current.clear();
      return;
    }
    sent.current.clear();
    latest.current = params;
  }, [params]);

  function update(change: AddressChange) {
    const next = new URLSearchParams(latest.current);
    change(next);
    latest.current = next;
    sent.current.add(next.toString());
    setParams(next, { replace: true });
  }

  return { params, latest, update };
}
