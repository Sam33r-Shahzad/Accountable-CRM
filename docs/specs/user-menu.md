# Spec: User menu

The menu under your initials in the top bar: who you are, the theme, and signing out. Part of the spec: [`docs/spec.md`](../spec.md) is the summary and the index.

- At the right of the top bar, on every page, your initials in a Sea Green circle with Midnight text: the first letters of the first and last words of your name, such as PT for Pat Tester, or the first letter of your email if Supabase has no name for you. Its label for screen readers is "Menu for" and your name or email.
- Clicking it, or Enter or Space on it, opens a menu under it, lined up with its right edge:
  - your name, if there is one, and your email
  - **Theme**: Light, Dark and System, with the chosen one marked. See `theme.md`
  - **Sign out**. See `sign-in.md`
- The arrow keys move through the menu, and Escape closes it and puts the focus back on the initials. Choosing a theme closes it too.
- In dark, the menu is `#0B3341`, a step lighter than the black panels, as every menu is.
