import { AuthClient, isAuthApiError, isAuthRetryableFetchError, type Session } from "@supabase/auth-js";
import { useSyncExternalStore } from "react";
import type { Person } from "@/lib/people";

export const SESSION_KEY = "accountable-session";
export const SESSION_ENDED = "Your session has ended. Sign in again.";

export type SignInState = { state: "checking" } | { state: "signed-out"; ended: boolean } | { state: "signed-in"; user: Person };

let client: InstanceType<typeof AuthClient> | undefined;
let current: SignInState = { state: "checking" };
let ended = false;
const listeners = new Set<() => void>();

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

export async function signOut() {
  await auth().signOut({ scope: "local" });
}

export async function endSession() {
  ended = true;
  await signOut();
}

export async function accessToken(): Promise<string | undefined> {
  const { data } = await auth().getSession();
  return data.session?.access_token;
}
