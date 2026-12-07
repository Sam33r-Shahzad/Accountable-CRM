# Spec: Theme

Light, dark or system, chosen in the user menu, how the choice is kept, and the dark colors. Part of the spec: [`docs/spec.md`](../spec.md) is the summary and the index.

- The user menu, under your initials at the right of the top bar, has **Theme** with three choices: **Light**, **Dark** and **System**. The chosen one is marked. It works by keyboard, as the menu does.
- **System** follows the device's own light or dark setting, and changes the moment the device does, with no reload.
- Light is the default, even on a dark device. The choice is kept in the browser, not the database, so it survives a refresh and a restart. Clearing the browser's data, or using another browser, starts in light again. A browser that chose dark before this menu existed stays dark.
- If the browser blocks storage, the choice still works until the page is reloaded or closed, and a message says so, such as "Dark theme is on, but it can't be remembered because this browser blocks storage." A reload then starts in light.
- Each open tab keeps the theme it had until it's refreshed, so choosing in one tab doesn't change the others.
- A page opened in dark, or in System on a dark device, is dark from the first moment, with no flash of light. So is the sign-in screen.
- Every section follows the theme, including the sign-in screen, the top bar, the search dropdown, the user menu, tables, forms, panels, dialogs, menus, messages, badges and charts. So do the parts the browser draws itself, such as date pickers, scrollbars and its own form warnings.
- All colors are tokens in one place, `frontend/src/styles.css`. Each token that changes has a light value and a dark value. Components use the tokens. A fixed brand color is used only where it looks the same in both modes: the Midnight sidebar, the main button, and stage and status fills.

| Use | Light mode | Dark mode |
|---|---|---|
| Page | `#F0F4F5` | `#04232E` |
| Panels, cards, dialogs, side panels | White | Black |
| Menus and select lists | White, with a shadow | `#0B3341`, a step lighter than black, as a shadow doesn't show on black |
| Behind a dialog or side panel | Midnight at 40% | The page color at 85%, so a black dialog stands out the way a panel does |
| Toasts and chart tooltips | Midnight with white text | Sea Mist with Midnight text |
| Pipeline columns, table lines | `#E3EAEC` | `#0B3341` |
| Main text | Midnight `#073B4C` | Sea Mist `#CDD8DB` |
| Secondary text | `#4A6B78` | `#93ABB4` |
| Main button | Sea Green with Midnight text | Sea Green with Midnight text |
| Stage, status and chart colors | The brand colors | The same brand colors |
| Won badge | Midnight with white text | Midnight with white text |
| Lost badge | Sea Mist with Midnight text | Sea Mist with Midnight text |

Small text in dark mode is at least 4.5:1 on black and on the dark page, the same rule as light mode. Sea Green, Marigold and Coral are bright enough to use as they are. Cerulean and Raspberry are lightened for small text: cerulean `#4FB8DC` and raspberry `#F47A96`. White on Cerulean and on Raspberry stays for large or bold text only. Tinted badge backgrounds, such as the ones for Late, Overdue and Today, use dark tints that keep their text at 4.5:1: `#3A1220` for Late and Overdue, `#083545` for Today. `frontend/src/lib/contrast.test.ts` checks every pair against the tokens.
