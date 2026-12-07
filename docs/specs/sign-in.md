# Spec: Signing in

Who can use Accountable, signing in and out, and what happens when it fails. Part of the spec: [`docs/spec.md`](../spec.md) is the summary and the index.

## Who can sign in

- Everyone signs in with an email and password, with Supabase Auth. There's no sign-up page: people are added in Supabase's dashboard (Authentication > Users), with "Auto Confirm User" ticked.
- A person's name comes from `full_name` in their user metadata, set in the dashboard or with `update auth.users set raw_user_meta_data = raw_user_meta_data || '{"full_name": "Priya Nair"}' where email = '...'`. Without one, the app shows their email.
- Everyone can do everything. There are no roles.
- Not included: signing in with Google or a magic link, and resetting a forgotten password.

## The sign-in screen

- Signed out, every address shows the sign-in screen in place of the page, so after signing in you land on the page you asked for. The tab says "Sign in | Accountable".
- A white panel in the middle of the page: "Accountable", "Sign in to continue", **Email**, **Password** and one main button, **Sign in**. Both fields are required, and the browser offers to fill them in.
- While waiting, the button says "Signing in…" and can't be pressed again.
- A problem shows above the fields, keeps the email, and empties the password:

| When | It says |
|---|---|
| The email and password don't match | That email and password don't match. |
| Supabase can't be reached | Can't reach the sign-in service. Check your internet connection and try again. |
| Too many tries | Too many tries. Wait a minute, then try again. |
| Anything else | Signing in didn't work. Try again in a moment. |

- While the stored session is read, for a moment at first, the page stays empty, so the sign-in screen doesn't flash for someone already signed in.

## Staying signed in

- The session is kept in the browser, so a reload or a restart of the browser stays signed in. The session refreshes itself before it expires.
- The session is shared between tabs: signing in or out in one tab does the same in the others.
- If the browser blocks storage, signing in still works until the page is reloaded or closed.
- If the API refuses the session (it was revoked, or Accountable's sign-in was set up again), the app signs out and the sign-in screen says "Your session has ended. Sign in again." A form being filled in at that moment is lost.
- **Sign out**, in the user menu, signs out this browser only: other devices stay signed in. It shows the sign-in screen at once, at the same address, and clears everything loaded for that person, so nothing of theirs stays on screen for the next one.
