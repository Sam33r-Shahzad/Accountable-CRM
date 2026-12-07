# Spec: Look

Layout, surfaces, fonts, colors, badges and charts. Part of the spec: [`docs/spec.md`](../spec.md) is the summary and the index.

The brand skill asks for something clear, trustworthy, modern and practical, with a visible hierarchy, readable spacing and no clutter. The brand takes priority over any general design guidance.

- **Layout:** a sidebar with the five sections and the **Dark mode** switch at its bottom, and the page beside it, with a top bar above every page holding the search box on the left and the user's initials on the right, in a Sea Green circle with Midnight text. The top bar is on the page background with no border, and stays at the top of the window while the page scrolls, over the page as it goes by. Signed out, the sign-in screen is a white panel in the middle of the page background, with the one main button, **Sign in**. Designed for 1280 pixels wide and up. Spacing in steps of 4 pixels, with the same page heading, panel and table styles everywhere.
- **Surfaces:** `#F0F4F5` page, white rounded panels with no outline. In dark mode, a `#04232E` page with black panels and cards. No one-edge borders and no decorative gradients.
- **Fonts:** Instrument Sans for text and JetBrains Mono for numbers. They are bundled with the app, so they work offline.
- **Main button:** Sea Green with Midnight text, one per view where possible.
- **Wording:** short, plain labels. Money looks like `$12,500` and dates like `Dec 4, 2026`.

| Use | Color |
|---|---|
| New, Qualified, Proposal, Negotiation | Sea Green, Marigold, Coral, Cerulean |
| Won | Midnight with white text |
| Lost | Sea Mist with Midnight text |
| Lead, Qualified contact, Customer | Marigold, Coral, Sea Green |
| Late and overdue | Raspberry, used for nothing else |

In light mode, darker colors for small text, all at least 4.5:1 on white and on the page background: green `#04795B`, marigold `#8A5A00`, coral `#A8431F`, cerulean `#0D6A89`, raspberry `#B81E46`, secondary text `#4A6B78`. White on Cerulean (4.0:1) and on Raspberry (3.6:1) is below that standard, so those pairs are for large or bold text only.

A badge always has its name in words, because Marigold and Coral are hard to tell apart at a glance. Badges for open stages are a small square of the stage's color beside its name, since small text on Cerulean is hard to read in white or Midnight. Won and Lost badges are filled.

**Charts:**

- The line is Cerulean. The bars and the funnel are Sea Green, with their values printed in Midnight because Sea Green is faint on white. In dark mode the values are printed in Sea Mist, and the line keeps Cerulean, at 4.1:1 or more against the dark surfaces.
- The segmented bar uses the stage colors, with gaps between segments and each stage's name and figures listed below.
- Each chart has one axis at most, light gridlines, and exact figures on hover. The same figures are available as a table.

Every screen has a loading state, an empty state that says what to do next, and an error message that keeps what was typed. Everything works by keyboard, with visible focus.
