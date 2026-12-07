import { AuthClient, isAuthApiError, isAuthRetryableFetchError, type Session } from "@supabase/auth-js";
import { useSyncExternalStore } from "react";
import type { Person } from "@/lib/people";

/** Where the session is kept. auth-js shares it between tabs, so signing in or out in one does the same in the others. */
export const SESSION_KEY = "accountable-session";
export const SESSION_ENDED = "Your session has ended. Sign in again.";

export type SignInState = { state: "checking" } | { state: "signed-out"; ended: boolean } | { state: "signed-in"; user: Person };

let client: InstanceType<typeof AuthClient> | undefined;
let current: SignInState = { state: "checking" };
let ended = false;
const listeners = new Set<() => void>();

/** Supabase's sign-in client, made when first needed. The browser holds only the publishable key. */
function auth() {
  if (!client) {
    client = new AuthClient({
      url: `${__SUPABASE_URL__}/auth/v1`,
      headers: { apikey: __SUPABASE_PUBLISHABLE_KEY__ },
      storageKey: SESSION_KEY,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    });
    // Called once at first with the stored session, if any, then on every sign-in, refresh and sign-out, in any tab.
    client.onAuthStateChange((_event, session) => {
      current = session ? { state: "signed-in", user: userOf(session) } : { state: "signed-out", ended };
      for (const listener of listeners) listener();
    });
  }
  return client;
}

export function userOf(session: Session): Person {
  const about = session.user.user_metadata ?? {};
  return { name: String(about.full_name || about.name || "").trim(), email: session.user.email ?? "" };
}

/** Whether someone is signed in, and who. Starts as "checking" while the stored session is read. */
export function useSignIn(): SignInState {
  return useSyncExternalStore(
    (listener) => {
      auth();
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}

/** Signs in. Returns what went wrong, in words for the screen, or nothing if it worked. */
export async function signIn(email: string, password: string): Promise<string | undefined> {
  ended = false;
  const { error } = await auth().signInWithPassword({ email: email.trim(), password });
  return error ? signInProblem(error) : undefined;
}

export function signInProblem(error: unknown): string {
  if (isAuthRetryableFetchError(error)) return "Can't reach the sign-in service. Check your internet connection and try again.";
  if (isAuthApiError(error) && error.code === "invalid_credentials") return "That email and password don't match.";
  if (isAuthApiError(error) && error.code === "over_request_rate_limit") return "Too many tries. Wait a minute, then try again.";
  return "Signing in didn't work. Try again in a moment.";
}

/** Signs out of this browser only, so other devices stay signed in. */
export async function signOut() {
  await auth().signOut({ scope: "local" });
}

/** For when the API refuses the session: signs out, and the sign-in screen says why. */
export async function endSession() {
  ended = true;
  await signOut();
}

/** The current access token, refreshed first if it has expired. */
export async function accessToken(): Promise<string | undefined> {
  const { data } = await auth().getSession();
  return data.session?.access_token;
}
