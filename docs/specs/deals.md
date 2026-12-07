# Spec: Deals: stages, late deals and expected revenue

What happens when a deal's stage changes, and when a deal counts as late. Part of the spec: [`docs/spec.md`](../spec.md) is the summary and the index.

## Deal stages

| Stage | Usual probability | Open or closed |
|---|---|---|
| New | 10% | Open |
| Qualified | 25% | Open |
| Proposal | 50% | Open |
| Negotiation | 75% | Open |
| Won | 100%, fixed | Closed |
| Lost | 0%, fixed | Closed |

Changing a deal's stage, by dragging or in its form, does all of this together:

- sets the new stage's usual probability. A probability set by hand is kept until the stage changes
- adds "Moved from Proposal to Negotiation" to the timeline and to the dashboard's recent activity
- on moving to Won or Lost, sets the close date to today. It can be edited afterwards
- on moving between Won and Lost, sets the close date to today again
- on moving to Won, makes the main contact a customer
- on reopening a won or lost deal, brings back its earlier expected close date, so undoing an accidental drag loses nothing. If that date has passed, the deal shows as late

In the form, the new probability and close date appear as soon as the stage is picked, and can be changed before saving.

Other rules:

- A won or lost deal's close date can't be in the future, because its revenue would be missing from the charts.
- A deal created as Won or Lost uses the close date entered, keeps it as the expected date in case the deal is reopened, and adds no "Moved from" entry. A deal created as Won makes its main contact a customer.
- A contact made a customer by a won deal stays a customer if the deal is reopened. Changing the main contact of a deal that's already won doesn't make the new contact a customer. The status can always be changed by hand.

An open deal is **late** when its close date is before today. It stands out in the deals table and on its pipeline card. **Expected revenue** is value times probability, for open deals only.
