# Intent: the dark mode switch back in the sidebar

## Problem

The theme moved into the user menu with the multi-user change, behind a click on your initials. It was easier to reach as the **Dark mode** switch at the bottom of the sidebar, where it was before.

## Proposed outcome

The **Dark mode** switch is back at the bottom of the sidebar, on every page, as it was: a moon, the words "Dark mode" and an on/off switch. The user menu loses its Theme section and keeps who you are and **Sign out**.

## Constraints

- The switch looks and behaves as it did before the multi-user change: it works by keyboard, says whether it's on, and stays at the bottom of the window while the page scrolls.
- Two themes only, light and dark. System goes, and nothing follows the device's setting any more.
- Light stays the default, and the choice is still kept in the browser, with the same storage key, so a browser that chose light or dark keeps it.
- A browser that chose System before this change starts in whatever the device is set to when the page opens, with no flash, and the switch then sets light or dark from there.
- If the browser blocks storage, the switch still works until a reload and a message says so, as before.
- The sign-in screen, which has no sidebar, still follows the saved choice.
- Every dark color, token and contrast rule stays as it is.
- No new dependencies.

## Not in this change

- Any other change to the user menu or the sidebar.
- A theme switch on the sign-in screen.

## Success criteria

1. npm run check passes.
2. An end-to-end test turns dark mode on with the sidebar switch, reloads and finds it still dark, then turns it off.
3. The user menu shows no Theme section.
4. The spec (`theme.md`, `user-menu.md`, `look.md` and `docs/spec.md` where they mention the theme) describes the switch and no longer describes System.
5. Screenshots of the sidebar with the switch, in both modes, are saved in docs/changes/sidebar-theme-switch/.
