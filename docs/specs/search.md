# Spec: Search

The search box in the top bar, which finds any organization, contact or deal. Part of the spec: [`docs/spec.md`](../spec.md) is the summary and the index.

- The box is at the left of the top bar, on every page, with the hint "Search organizations, contacts, deals" and a `/` key shown at its end. Pressing `/` anywhere except in a text field puts the cursor in it.
- It finds organizations, contacts and deals whose name contains what's typed, ignoring case, on every letter, accented ones included. Only names are searched. `%` and `_` match themselves.
- Results appear in a dropdown under the box, grouped under **Organizations**, **Contacts** and **Deals**, in name order, at most 5 of each. A contact or deal shows its organization beside it, to tell apart ones with the same name.
- It searches once typing has stopped for 150 ms. Until the first answer comes, it says "Searching…". With no results it says "Nothing matches “…”". If the search fails, the dropdown shows why.
- The arrow keys move through the results, and Enter or a click opens the record and empties the box. Escape closes the dropdown and keeps the text. Leaving the box closes it too.
- The tables' own search boxes still search their table, in the browser, as before.
- `GET /api/search?q=` returns `{organizations, contacts, deals}`, each a list of `id` and `name`, with `organization_name` for contacts and deals. Empty `q` returns nothing, and more than 200 characters is refused.
