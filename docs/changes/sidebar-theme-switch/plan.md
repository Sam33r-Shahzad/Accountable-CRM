# Plan: the dark mode switch back in the sidebar

How `intent.md` is built. Read it first, with `docs/spec.md`, `docs/specs/theme.md` and `docs/specs/user-menu.md`.

The switch comes back as it was before the multi-user change (`a66b4ec`'s `mode-switch.tsx`), on top of the theme code that change left: `currentMode` and `chooseMode` in `mode.ts`, which keep each tab's choice.

## Files that change

| File | Change |
|---|---|
| `frontend/src/lib/mode.ts` | `Mode` is `"light" \| "dark"`. `readMode` turns a saved `"system"` into the device's setting at that moment, so it never comes back as a choice. `looksDark`, `onDeviceChange` and `followDevice` go, as nothing follows the device any more. `applyMode`, `saveMode`, `currentMode` and `chooseMode` stay |
| `frontend/src/lib/mode.test.ts` | Drops the System tests. Adds: a saved `"system"` reads as light or dark from the device, and the script in `index.html` does the same |
| `frontend/index.html` | The script keeps its logic, as a saved `"system"` already opens as the device is set. Only its comment changes |
| `frontend/src/main.tsx` | No more `followDevice()` |
| `frontend/src/components/mode-switch.tsx` | New, as it was: a moon, "Dark mode" and an on/off switch, `role="switch"` with `aria-checked`. Uses `currentMode` and `chooseMode`. Blocked storage gives the toast "Dark mode is on, but it can't be remembered because this browser blocks storage." (or "Light mode ...") |
| `frontend/src/components/sidebar.tsx` | The switch at the bottom, under `mt-auto`, inside the sidebar's sticky part, so it stays at the bottom of the window |
| `frontend/src/components/user-menu.tsx` | The Theme label, radio group and its separator go |
| `e2e/theme.spec.ts` | Rewritten for the switch: off at first even on a dark device, on every page; on and off remembered after reloads; a saved System opens as the device; dark before the app starts; dialogs, panels, menus and charts; blocked storage; each tab keeps its own; keyboard |
| `e2e/user-menu.spec.ts` | The menu has no theme choices |
| `.claude/agents/ui-check.md` | Test each page in both modes with the sidebar switch. No System step |
| `docs/specs/theme.md` | The switch in the sidebar, two themes, what a saved System does. No System choice |
| `docs/specs/user-menu.md` | Name, email and Sign out only |
| `docs/spec.md` | The index lines for the user menu and the theme |
| `docs/specs/look.md` | The layout names the switch at the bottom of the sidebar |
| `docs/specs/testing.md` | The Theme row |
| `docs/STATUS.md` | What's done |

## Order of work

1. `mode.ts` and its tests, `index.html`, `main.tsx`.
2. The switch, the sidebar and the user menu.
3. The end-to-end tests.
4. The spec, ui-check and STATUS.
5. `npm run check`, then screenshots of the sidebar in both modes, with `npm run dev -- --test`, saved here.

## Risks

| Risk | What we do |
|---|---|
| Someone on System sees a flash of light, or the wrong mode, after the change | The `index.html` script and `readMode` read a saved System the same way, from the device, and a test covers each |
| The tests still look for the menu's theme | Every test that used the menu's theme is rewritten, and `user-menu.spec.ts` checks it's gone |

## Proof

- `mode.test.ts`: reading, saving and applying light and dark; a saved System reads as the device; the `index.html` script for each saved value and for blocked storage; choosing with storage blocked.
- `theme.spec.ts`: as listed above.
- `user-menu.spec.ts`: the menu has the name, email and Sign out, and no theme choices.
- Screenshots: `sidebar-light.png` and `sidebar-dark.png` here, and `user-menu-dark.png`, the menu without its theme.

## What changed while building

- **The scroll test checks the switch's place to within a pixel.** Once the page scrolls, Chrome puts the sticky sidebar a fraction of a pixel off, so an exact match failed.
- **A third screenshot, `user-menu-dark.png`**, to show the menu without its Theme section.
