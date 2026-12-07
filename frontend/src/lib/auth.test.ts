// @vitest-environment jsdom
import { AuthApiError, AuthRetryableFetchError, type Session } from "@supabase/auth-js";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

// A stand-in for Supabase's client, which keeps whoever it's told is signed in.
const supabase = vi.hoisted(() => {
  const state = { listener: undefined as undefined | ((event: string, session: unknown) => void), session: null as unknown };
  return {
    state,
    signInWithPassword: vi.fn(),
    signOut: vi.fn(async () => {
      state.listener?.("SIGNED_OUT", null);
      return { error: null };
    }),
  };
});

vi.mock("@supabase/auth-js", async (original) => ({
  ...(await original<typeof import("@supabase/auth-js")>()),
  AuthClient: class {
    constructor(readonly options: object) {}
    onAuthStateChange(listener: (event: string, session: unknown) => void) {
      supabase.state.listener = listener;
    }
    signInWithPassword = supabase.signInWithPassword;
    signOut = supabase.signOut;
    getSession = async () => ({ data: { session: supabase.state.session } });
  },
}));

const { accessToken, endSession, signIn, signInProblem, signOut, useSignIn, userOf } = await import("./auth");

const session = (about: object, email = "pat@example.test") =>
  ({ access_token: "the-token", user: { email, user_metadata: about } }) as unknown as Session;

beforeEach(() => vi.clearAllMocks());

test("a session's user is their full name, else their name, and their email", () => {
  expect(userOf(session({ full_name: " Pat Tester " }))).toEqual({ name: "Pat Tester", email: "pat@example.test" });
  expect(userOf(session({ name: "Pat" }))).toEqual({ name: "Pat", email: "pat@example.test" });
  expect(userOf(session({}, "lee@example.test"))).toEqual({ name: "", email: "lee@example.test" });
});

test("each sign-in problem is said in plain words", () => {
  expect(signInProblem(new AuthApiError("Invalid login credentials", 400, "invalid_credentials"))).toBe(
    "That email and password don't match.",
  );
  expect(signInProblem(new AuthRetryableFetchError("Failed to fetch", 0))).toBe(
    "Can't reach the sign-in service. Check your internet connection and try again.",
  );
  expect(signInProblem(new AuthApiError("Slow down", 429, "over_request_rate_limit"))).toBe(
    "Too many tries. Wait a minute, then try again.",
  );
  expect(signInProblem(new Error("Something else"))).toBe("Signing in didn't work. Try again in a moment.");
});

test("checking, then signed in, then signed out, with the reason when the session ended", async () => {
  const { result } = renderHook(() => useSignIn());
  expect(result.current).toEqual({ state: "checking" });

  act(() => supabase.state.listener?.("INITIAL_SESSION", session({ full_name: "Pat Tester" })));
  expect(result.current).toEqual({ state: "signed-in", user: { name: "Pat Tester", email: "pat@example.test" } });

  await act(() => signOut());
  expect(supabase.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(result.current).toEqual({ state: "signed-out", ended: false });

  await act(() => endSession());
  expect(result.current).toEqual({ state: "signed-out", ended: true });
});

test("signing in trims the email, and says what went wrong", async () => {
  supabase.signInWithPassword.mockResolvedValueOnce({ error: null });
  expect(await signIn(" pat@example.test ", "secret")).toBeUndefined();
  expect(supabase.signInWithPassword).toHaveBeenCalledWith({ email: "pat@example.test", password: "secret" });

  supabase.signInWithPassword.mockResolvedValueOnce({ error: new AuthApiError("Invalid login credentials", 400, "invalid_credentials") });
  expect(await signIn("pat@example.test", "wrong")).toBe("That email and password don't match.");
});

test("the access token is the current session's", async () => {
  supabase.state.session = null;
  expect(await accessToken()).toBeUndefined();
  supabase.state.session = session({});
  expect(await accessToken()).toBe("the-token");
});
