# Spec: Dark mode

The switch, how the choice is kept, and the dark colors. Part of the spec: [`docs/spec.md`](../spec.md) is the summary and the index.

- A **Dark mode** switch at the bottom of the sidebar, on every page, turns dark mode on and off. It works by keyboard and says whether it's on. It stays at the bottom of the window while the page scrolls.
- Light mode is the default. The choice is kept in the browser, not the database, so it survives a refresh and a restart. Clearing the browser's data, or using another browser, starts in light mode again.
- If the browser blocks storage, the switch still works until the page is closed, and a message says the choice can't be remembered. A refresh then starts in light mode.
- Each open tab keeps the mode it had until it's refreshed, so switching in one tab doesn't change the others.
- A page opened in dark mode is dark from the first moment, with no flash of light mode.
- Every section follows the mode, including tables, forms, panels, dialogs, menus, messages, badges and charts. So do the parts the browser draws itself, such as date pickers, scrollbars and its own form warnings. Light mode looks exactly as it did before dark mode was added, apart from the switch.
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
