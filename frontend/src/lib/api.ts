import { useQueryClient } from "@tanstack/react-query";

/** Calls the API. If it fails, the error's message can be shown as it is. */
export async function request<T>(method: string, path: string, body?: object): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: body && { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  }).catch(() => undefined);
  if (response?.status === 204) return undefined as T;
  const result = await response?.json().catch(() => undefined);
  if (response?.ok) return result;
  throw new Error(result?.detail ?? "Accountable isn't responding. Check it's still running, then try again.");
}

/** Saves a change, then refreshes everything on the screen. `before` runs first, such as leaving a deleted record. */
export function useSave() {
  const client = useQueryClient();
  return async (method: "POST" | "PATCH" | "DELETE", path: string, body?: object, before?: () => void) => {
    await request(method, path, body);
    before?.();
    await client.invalidateQueries();
  };
}
