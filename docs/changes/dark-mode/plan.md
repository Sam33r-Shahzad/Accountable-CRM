# Plan: dark mode

Builds what `intent.md` asks for, as described in the Dark mode section of `docs/spec.md`.

## How it works

- Dark mode is a `dark` class on `<html>`. `frontend/src/styles.css` keeps every color token in `@theme` with its light value, as today, and a `.dark` block gives the dark value of each token that changes. Tailwind 4's utilities read the tokens as CSS variables, so components need no `dark:` variants and there are no scattered overrides.
- Components stop using fixed colors for surfaces and ink, such as `bg-white`, `text-midnight` and `#fff`. They use named tokens instead. A fixed brand color stays only where it is the same in both modes: the Midnight sidebar, Sea Green buttons with Midnight text, stage and status fills, and the Won and Lost badges.
- The choice is kept in `localStorage` under one key, `accountable-mode`, set to `dark` or `light`. Anything else, or storage that can't be read, means light. If storage can't be written, the mode still changes and a message says it can't be remembered (added after review: failing quietly broke `docs/STANDARDS.md`).
- A small inline script at the top of `index.html` reads the key and adds the class before the stylesheet paints, so a dark page never flashes light. The app's own code reads and writes the same key through `frontend/src/lib/mode.ts`.
- `.dark` also sets `color-scheme: dark`, so the browser's own parts, such as scrollbars, date pickers and select lists, go dark too.
- No new dependencies. The toggle is a button with `role="switch"` and `aria-checked`, which needs no library. The toaster already comes from `sonner`, and it is styled through tokens.

### New and changed tokens

New tokens, with the same light value as the fixed color they replace, so light mode doesn't change:

| Token | Light | Dark | Replaces |
|---|---|---|---|
| `panel` | `#fff` | `#000` | `bg-white` on panels, cards, tables, forms, checkboxes, and `#fff` halos in charts |
| `ink` | Midnight | Sea Mist | `text-midnight` and `var(--color-midnight)` where it means body text or chart figures |
| `overlay` | Midnight at 40% | The page color at 85% | `bg-midnight/40` behind dialogs and side panels. Planned as black at 60%, but on screen a black dialog had no visible edge |
| `callout` / `callout-foreground` | Midnight / white | Sea Mist / Midnight | `#fff` and Midnight in `sonner.tsx`, and the chart tooltip. Planned as `toast`, renamed because tooltips share it |
| `destructive-foreground` | White | Midnight | `text-white` on the destructive button |
| `late-tint` | `#FDE8ED` | `#3A1220` | `bg-[#fde8ed]` on Late and Overdue |
| `today-tint` | `#E0F0F5` | `#083545` | `bg-[#e0f0f5]` on Today |

Existing tokens that get a dark value: `page`, `grid` (`#0B3341`), `background`, `foreground`, `popover` (`#0B3341`, added on screen: a black menu had no visible edge on a black side panel), `popover-foreground`, `secondary`, `secondary-foreground`, `muted`, `muted-foreground` (`#93ABB4`), `accent`, `accent-foreground`, `destructive` (Sea Mist), `border`, `input`, `cerulean-text` (`#4FB8DC`), `raspberry-text` (`#F47A96`). In dark mode, `marigold-text` and `coral-text` use the brand Marigold and Coral, which pass on dark surfaces.

## Files that change

| File | Change |
|---|---|
| `frontend/index.html` | Inline script that sets the `dark` class before the first paint |
| `frontend/src/styles.css` | New tokens, the `.dark` block, `color-scheme`, and body text from `ink` |
| `frontend/src/lib/mode.ts` (new) | Reads, saves and applies the mode. The storage key is defined once here |
| `frontend/src/lib/mode.test.ts` (new) | Unit tests for `mode.ts` |
| `frontend/src/lib/contrast.test.ts` (new) | Reads `styles.css` and checks each text and background pair in both modes |
| `frontend/src/components/mode-switch.tsx` (new) | The "Dark mode" switch, and the message when the choice can't be saved |
| `frontend/src/components/sidebar.tsx` | Puts the switch at the bottom of the sidebar |
| `frontend/src/components/ui/sonner.tsx` | Toast colors from tokens |
| `frontend/src/components/ui/button.tsx` | Destructive text from `destructive-foreground` |
| `frontend/src/components/ui/sheet.tsx`, `alert-dialog.tsx` | Overlay from `overlay` |
| `frontend/src/components/page.tsx`, `loaded.tsx`, `data-table.tsx`, `checkbox.tsx` | `panel` and `ink` in place of white and Midnight |
| `frontend/src/crm/activities/activity-form.tsx`, `follow-up-badge.tsx`, `entry-icon.tsx` | Tokens and tints in place of fixed colors |
| `frontend/src/crm/deals/stage-badge.tsx`, `deal-page.tsx` | `late-tint` and `panel` |
| `frontend/src/crm/contacts/contact-page.tsx`, `organizations/organization-page.tsx`, `pipeline/card.tsx` | `panel` in place of `bg-white` |
| `frontend/src/crm/contacts/status-badge.tsx` | Midnight text on the brand fills, which would otherwise take the light ink in dark mode |
| `frontend/src/crm/dashboard/months-chart.tsx`, `funnel-chart.tsx`, `chart-with-table.tsx` | Halos from `panel`, figures and values from `ink` |
| `e2e/dark-mode.spec.ts` (new) | The end-to-end test |
| `docs/changes/dark-mode/*.png` (new) | Screenshots of the dashboard and pipeline in both modes |
| `docs/BRAND.md` | Adds the lighter cerulean and raspberry used for small text on dark |
| `docs/STATUS.md` | Records the change |
| `docs/spec.md` | Matches what was built, including behaviors found while building |

The backend and the database don't change. `side-panel.tsx` and `pipeline/column.tsx` were planned to change, but they already used tokens.

## Order of work

### Phase 0: branch and baseline

1. Create the `dark-mode` branch from `main`, and move the intent, plan and spec edit onto it.
2. Run `npm run dev` with sample data. Using a throwaway Playwright script in the scratchpad, take a full-page screenshot of every screen at 1280 pixels wide: the five sections, one of each record page, an open side panel, a delete dialog, a toast and a chart tooltip. This is the baseline that shows light mode hasn't changed. It isn't committed.

### Phase 1: tokens, light mode only

3. Add the new tokens to `styles.css` with their light values, and move every component in the table above onto tokens. Add no dark values yet.
4. Search the frontend for `#` colors, `white`, `black` and `midnight`. Anything left must be a brand color that is the same in both modes, and gets a one-line comment saying why.
5. Take the screenshots again and compare them with the baseline pixel for pixel, on the same day so the sample data matches. They must be identical. Run `npm run check`.

### Phase 2: dark values

6. Add the `.dark` block with every dark value, and `color-scheme: dark`.
7. Write `contrast.test.ts` and choose the two tints so it passes.
8. Add the `dark` class by hand in the browser and look at every screen, including dialogs, menus, select lists, date pickers, toasts, chart tooltips, hover and focus states, empty states and error messages. Fix any token that looks wrong. Check every screen against the brand skill: clear hierarchy, consistent badges, nothing lost against the dark surfaces.

### Phase 3: remembering the choice and the switch

9. Write `mode.ts` with its unit tests first, then the inline script in `index.html`.
10. Add `mode-switch.tsx` to the bottom of the sidebar. It is labeled "Dark mode", works by Tab, Space and Enter, has a visible focus ring, and announces whether it's on.
11. Write `e2e/dark-mode.spec.ts`.

### Phase 4: proof and docs

12. Take the four screenshots with sample data and save them in this folder: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`.
13. Compare the light screens with the phase 0 baseline once more.
14. Walk through every section and action in Chrome in both modes, with no console errors.
15. Update `docs/BRAND.md` and `docs/STATUS.md`. Check that `docs/spec.md` still matches what was built, and fix it where it doesn't.
16. Run `npm run check`.

## Risks

| Risk | What we do about it |
|---|---|
| Light mode changes without anyone noticing while colors move onto tokens | Phase 1 has no dark values at all, and ends with a pixel-for-pixel comparison against the baseline |
| A fixed color is missed and shows white or Midnight in dark mode | The search in step 4, the review of every screen in step 8, and the end-to-end test checks the surfaces of a dialog and a side panel |
| A dark page flashes light before React starts | The inline script runs before the stylesheet. The end-to-end test proves the class is set with the app's own code blocked |
| The inline script and `mode.ts` disagree about the key or its values | A unit test reads `index.html` and checks that it uses the same key and values as `mode.ts` |
| Storage can't be read, or holds an old or broken value | `mode.ts` falls back to light without an error, and the unit tests cover both cases |
| Third-party parts don't follow the tokens: Recharts, sonner, Radix portals, the browser's own controls | Recharts and sonner get token values. Portals sit inside `<html>`, so they inherit the class. `color-scheme: dark` handles the browser's controls. All of them are checked by eye in step 8 |
| The Won badge's Midnight fill almost disappears on black (1.7:1) | Its white text stays at 12:1 and the badge is named in words, so it meets the rules. Flagged in the review of step 8, and raised with the user if it looks wrong |
| Panels and page are close in dark mode (1.3:1), so the hierarchy is weaker | This follows `docs/BRAND.md`, as the intent decided. Spacing and headings carry the hierarchy. Checked in step 8 |
| The pixel comparison is flaky, because sample data is dated relative to today | Baseline and comparison run on the same day against the same database |
| The end-to-end tests run in parallel, and one test's choice leaks into another | Each Playwright test gets a fresh browser context with empty storage, so every other test starts in light mode |

## Proof

### Unit tests (Vitest)

`frontend/src/lib/mode.test.ts`:

- With nothing stored, the mode is light.
- After saving dark, reading gives dark. After saving light, reading gives light.
- A stored value that isn't `dark` or `light` reads as light.
- Storage that throws when read gives light and doesn't throw. Saving says whether the choice was kept.
- Applying dark adds the `dark` class to `<html>`, and applying light removes it.
- `index.html`'s inline script uses the same key and values as `mode.ts`.

`frontend/src/lib/contrast.test.ts`, which reads the token values from `styles.css`:

- In light mode, every small-text color is at least 4.5:1 on the panel and on the page, matching the figures in the spec.
- In dark mode, main text, secondary text, the brand Sea Green, Marigold and Coral, and the dark cerulean and raspberry text colors are each at least 4.5:1 on the panel and on the page.
- Text on the Late, Overdue and Today tints is at least 4.5:1 in both modes.
- Midnight on Sea Green, white on Midnight, and Midnight on Sea Mist are at least 4.5:1.

Both files are `.ts`, so they count towards the 80% coverage.

### End-to-end tests (Playwright)

`e2e/dark-mode.spec.ts`:

- **Starts light:** a new visitor sees light mode. `<html>` has no `dark` class, the page is `#F0F4F5` and panels are white.
- **On every page:** the "Dark mode" switch is in the sidebar on each of the five sections and on a record page, and is off.
- **Turns on and is remembered:** clicking the switch makes it on, adds the class, and turns the page `#04232E` and panels black. After a reload, the page is still dark and the switch is still on.
- **No flash:** with the app's own script blocked from loading, a reload still sets the `dark` class, which shows the inline script does it before React starts.
- **Everything follows:** in dark mode, a delete dialog and a side panel have black surfaces and Sea Mist text, and chart figures use the dark ink.
- **Keyboard:** the switch can be reached with Tab and toggled with Space, and it says whether it's on.
- **Turns off:** switching it off brings back light mode, and that is remembered after a reload too.
- **Blocked storage:** with storage blocked, the switch still turns dark mode on, a message says it can't be remembered, and a reload is light again.

The existing end-to-end tests run unchanged in light mode. Their console-error check also covers dark mode, because the new test uses the same fixtures.

### By hand

- The pixel comparison of light mode against the phase 0 baseline is identical.
- The four screenshots are saved in this folder.
- A full walkthrough in Chrome, in both modes, with no console errors.
- `npm run check` passes.
