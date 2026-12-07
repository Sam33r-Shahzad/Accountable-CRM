# Spec: Pipeline

The board of deal cards, one column per stage. Part of the spec: [`docs/spec.md`](../spec.md) is the summary and the index.

- Six columns in stage order. Each card shows the deal's name, organization, value, close date, and a Late label if it applies.
- The board shows the total value and expected revenue of open deals. Each column shows its number of deals, value and expected revenue. Won and Lost show value only.
- A card can be dropped anywhere in a column and stays where it's dropped, including after a refresh. Moving within a column changes only its place.
- A card moved by dragging updates the figures at once. Moves are saved one at a time in the order they were made. If saving fails, the card goes back and a message says so.
- Each column has an Add deal button that starts the deal at that stage. New deals, and deals whose stage changes in a form, go to the top of the column.
- Cards can also be moved with the keyboard, including into empty columns.
