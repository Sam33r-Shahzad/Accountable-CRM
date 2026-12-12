
type Saved = { access_token: string } | null;
type Listener = (event: string, saved: Saved) => void;

export function fakeSupabase() {
  let saved: Saved = null;
  let listeners: Listener[] = [];

  function change(event: string, next: Saved) {
    saved = next;
    listeners.forEach((listener) => listener(event, next));
  }

  const auth = {
    onAuthStateChange(listener: Listener) {
      listeners.push(listener);
      return { data: { subscription: { unsubscribe: () => undefined } } };
    },
    getSession: async () => ({ data: { session: saved }, error: null }),
    signInWithPassword: async ({ email }: { email: string; password: string }): Promise<{ error: unknown }> => {
      change("SIGNED_IN", { access_token: `token-for-${email}` });
      return { error: null };
    },
    signOut: async () => {
      change("SIGNED_OUT", null);
      return { error: null };
    },
  };

  return {
    client: { auth },
    auth,
    load: (found: Saved) => change("INITIAL_SESSION", found),
    renew: (token: string) => change("TOKEN_REFRESHED", { access_token: token }),
    end: () => change("SIGNED_OUT", null),
    reset() {
      saved = null;
      listeners = [];
    },
  };
}
