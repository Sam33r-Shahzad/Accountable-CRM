# Spec: Dashboard

The landing page and how each figure is worked out. Part of the spec: [`docs/spec.md`](../spec.md) is the summary and the index.

"The last 12 months" means the current month and the 11 before it.

| Part | Shows |
|---|---|
| Headline figures | Revenue won this month, deals won this month, open pipeline, expected revenue |
| Line chart | Revenue won in each of the last 12 months, by close date |
| Bar chart | Number of deals won in each of the last 12 months |
| Open pipeline | Value and expected revenue at each open stage, with a thin segmented bar |
| Sales funnel | Value that reached each stage from New to Won |
| Follow-ups | Every follow-up not yet done, oldest date first, marked Overdue, Today or Upcoming |
| Recent activity | The latest 10 activities and stage changes, each with who added it, as in the timeline |

- The line and bar charts share one timeline and highlight the same month.
- The funnel covers open deals and deals closed in the last 12 months. Each deal counts at its current stage and every stage before it. A lost deal counts up to the last open stage it was in, and one created as Lost counts at New.
- Totals are shown in whole dollars.
- A follow-up can be ticked as done here, with an Undo. Each entry links to its contact or deal.
