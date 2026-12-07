# Spec: Theme

Light or dark, switched at the bottom of the sidebar, how the choice is kept, and the dark colors. Part of the spec: [`docs/spec.md`](../spec.md) is the summary and the index.

- A **Dark mode** switch at the bottom of the sidebar, on every page, turns dark mode on and off: a moon, the words "Dark mode" and an on/off switch, Sea Green when on. It works by keyboard, with Space or Enter, and says whether it's on. It stays at the bottom of the window while the page scrolls. The sign-in screen has no sidebar, so no switch, but follows the saved choice.
- There are two themes, light and dark. Nothing follows the device's own setting.
- Light is the default, even on a dark device. The choice is kept in the browser, not the database, so it survives a refresh and a restart. Clearing the browser's data, or using another browser, starts in light again.
- A browser that chose System when the user menu offered it opens in whatever the device is set to when the page opens, with no flash, and the switch shows that. Using the switch then keeps light or dark from there.
- If the browser blocks storage, the switch still works until the page is reloaded or closed, and a message says so: "Dark mode is on, but it can't be remembered because this browser blocks storage." (or "Light mode is on, ..."). A reload then starts in light.
- Each open tab keeps the mode it had until it's refreshed, so switching in one tab doesn't change the others.
- A page opened in dark is dark from the first moment, with no flash of light. So is the sign-in screen.
- Every section follows the theme, including the sign-in screen, the top bar, the search dropdown, the user menu, tables, forms, panels, dialogs, menus, messages, badges and charts. So do the parts the browser draws itself, such as date pickers, scrollbars and its own form warnings.
- All colors are tokens in one place, `frontend/src/styles.css`. Each token that changes has a light value and a dark value. Components use the tokens. A fixed brand color is used only where it looks the same in both modes: the Midnight sidebar and its switch, the main button, and stage and status fills.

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
