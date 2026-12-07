import { useQueryClient } from "@tanstack/react-query";
import { accessToken, endSession, SESSION_ENDED } from "@/lib/auth";

/** Calls the API as whoever is signed in. If it fails, the error's message can be shown as it is. */
export async function request<T>(method: string, path: string, body?: object): Promise<T> {
  const token = await accessToken();
  const response = await fetch(`/api/${path}`, {
    method,
    headers: { ...(body && { "Content-Type": "application/json" }), ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  }).catch(() => undefined);
  if (response?.status === 204) return undefined as T;
  if (response?.status === 401) {
    // auth-js refreshes the token before it expires, so this means the session really has ended.
    await endSession();
    throw new Error(SESSION_ENDED);
  }
  const result = await response?.json().catch(() => undefined);
  if (response?.ok) return result;
  throw new Error(result?.detail ?? "Accountable isn't responding. Check your internet connection, then try again.");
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
