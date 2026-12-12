import { createClient, isAuthRetryableFetchError, type AuthError } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";

export const SESSION_KEY = "accountable-session";

export const SESSION_ENDED = "Your session has ended. Sign in again.";
export const WRONG_DETAILS = "That email and password don't match.";
export const NO_SIGN_IN_SERVICE = "Can't reach the sign-in service. Check your internet connection.";
export const TOO_MANY_TRIES = "Too many tries. Wait a minute and try again.";

export type Session =
  { status: "checking" } | { status: "signed-in"; id: number } | { status: "signed-out"; message?: string };

const SIGNED_OUT: Session = { status: "signed-out" };

function sharedAppClient() {
  const url: string | undefined = import.meta.env.VITE_SUPABASE_URL;
  const key: string | undefined = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? createClient(url, key, { auth: { detectSessionInUrl: false } }) : null;
}

const supabase = sharedAppClient();

export const isSharedApp = supabase !== null;

function savedToken(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

let unsavedToken: string | null = null;

function keepToken(token: string | null) {
  unsavedToken = null;
  try {
    if (token === null) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, token);
  } catch {
    unsavedToken = token;
  }
}

let sessionsBegun = 0;

function newSession(): Session {
  sessionsBegun += 1;
  return { status: "signed-in", id: sessionsBegun };
}

let session: Session = supabase ? { status: "checking" } : savedToken() ? newSession() : SIGNED_OUT;
const listeners = new Set<() => void>();

function show(next: Session) {
  if (next === session) return;
  session = next;
  listeners.forEach((listener) => listener());
}

function begin() {
  if (session.status !== "signed-in") show(newSession());
}

export function useSession(): Session {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => session,
  );
}

export function currentSession(): Session {
  return session;
}

export async function currentToken(): Promise<string | null> {
  if (!supabase) return unsavedToken ?? savedToken();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function forgetToken() {
  if (supabase) await supabase.auth.signOut({ scope: "local" });
  else keepToken(null);
}

export function endSession(message: string) {
  if (session.status !== "signed-in") return;
  show({ status: "signed-out", message });
  void forgetToken();
}

export async function signOut() {
  show(SIGNED_OUT);
  await forgetToken();
}

export function signInWithToken(token: string) {
  keepToken(token);
  begin();
}

function signInMessage(error: AuthError) {
  if (isAuthRetryableFetchError(error)) return NO_SIGN_IN_SERVICE;
  if (error.status === 429 || error.code === "over_request_rate_limit") return TOO_MANY_TRIES;
  return WRONG_DETAILS;
}

export async function signInWithPassword(email: string, password: string): Promise<string | undefined> {
  if (!supabase) throw new Error("The local copy signs in without a password.");
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return signInMessage(error);
  begin();
}

function followSupabase(signedIn: boolean) {
  if (signedIn) begin();
  else if (session.status === "signed-in") show({ status: "signed-out", message: SESSION_ENDED });
  else if (session.status === "checking") show(SIGNED_OUT);
}

function followOtherTabs(event: StorageEvent) {
  if (event.key !== null && event.key !== SESSION_KEY) return;
  unsavedToken = null;
  show(SIGNED_OUT);
  if (savedToken()) begin();
}

if (supabase) supabase.auth.onAuthStateChange((_event, saved) => followSupabase(saved !== null));
else window.addEventListener("storage", followOtherTabs);
