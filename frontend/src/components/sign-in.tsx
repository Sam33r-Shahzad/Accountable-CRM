import { useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SESSION_ENDED, signIn, useSignIn } from "@/lib/auth";

/** Shows the app to someone signed in, and the sign-in screen to everyone else, at the address they asked for. */
export function SignedIn({ children }: { children: ReactNode }) {
  const signedIn = useSignIn();
  const client = useQueryClient();
  const signedOut = signedIn.state === "signed-out";

  useEffect(() => {
    // Nothing loaded for the last person stays in memory for the next.
    if (signedOut) client.clear();
  }, [signedOut, client]);

  if (signedIn.state === "checking") return null; // a moment, while the stored session is read
  if (signedIn.state === "signed-out") return <SignInScreen ended={signedIn.ended} />;
  return children;
}

function SignInScreen({ ended }: { ended: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState(ended ? SESSION_ENDED : "");
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    document.title = "Sign in | Accountable";
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setWaiting(true);
    const failed = await signIn(email, password);
    // Once signed in, this screen is gone, so there's nothing more to do.
    if (failed) {
      setProblem(failed);
      setPassword("");
      setWaiting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-page px-8">
      <form onSubmit={submit} aria-labelledby="sign-in-title" className="grid w-[360px] gap-5 rounded-2xl bg-panel px-8 pt-7 pb-8">
        <div>
          <p className="text-xl font-bold tracking-tight">Accountable</p>
          <h1 id="sign-in-title" className="mt-1 text-muted-foreground">
            Sign in to continue
          </h1>
        </div>
        {problem && (
          <p role="alert" className="rounded-lg bg-page px-3 py-2 font-medium text-coral-text">
            {problem}
          </p>
        )}
        <Field label="Email">
          {(id) => (
            <Input id={id} type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
          )}
        </Field>
        <Field label="Password">
          {(id) => (
            <Input
              id={id}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
        </Field>
        <Button type="submit" size="lg" disabled={waiting}>
          {waiting ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </main>
  );
}
