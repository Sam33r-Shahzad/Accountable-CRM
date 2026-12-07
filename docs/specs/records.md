# Spec: Records: organizations, contacts and deals

The rules every record follows, the Organizations, Contacts and Deals tables, each record's page, and deleting. Part of the spec: [`docs/spec.md`](../spec.md) is the summary and the index.

## Rules for records

| Record | Required | Optional |
|---|---|---|
| Organization | Name | Website, industry, notes |
| Contact | Name, status (starts as Lead) | Email, phone, job title, organization |
| Deal | Name, stage, value, close date | Organization, main contact, probability (starts at the stage's usual figure) |
| Activity | Type, description, when it happened (starts as now), one contact or one deal | Follow-up date, done |

- Values are US dollars, from $0 up to $999,999,999.99. Cents show only when there are some. Probability is a whole number from 0 to 100.
- An activity can't have happened in the future. Something still to do is a follow-up date.
- "Done" appears only on activities with a follow-up date.
- Choosing a deal's main contact fills in their organization if the deal has none.
- Duplicate names are allowed.

### Who added and changed it

- Everyone who signs in works on the same organizations, contacts, deals and activities.
- Each record and activity keeps who added it and who last changed it. Saving an edit that changes nothing doesn't count.
- Changes that follow from another count as that person's too: a deal won by someone makes its main contact a customer as changed by them, and marking a follow-up done changes the activity.
- Moving a deal to another stage changes the deal. Moving a card within its column only arranges the board, so it doesn't.
- A person shows as their name, else their email. The sample data, which nobody added, shows "Sample data".
- Two people can have the same record open. Each sees the other's changes on their next load, and when both save, the last one saved wins.

## Organizations, Contacts and Deals

| Table | Columns | Search covers |
|---|---|---|
| Organizations | Name, industry, website, contacts, open deals | Name, industry, website |
| Contacts | Name, organization, job title, email, phone, status | Name, organization, job title, email, phone |
| Deals | Name, organization, main contact, stage, value, probability, close date | Name, organization, main contact, stage |

- Every column sorts by clicking its heading. Stage sorts in pipeline order. Tables show 50 rows a page.
- Contacts also has a status filter, which works together with search.
- Search, sorting, filters and page number are kept in the web address, so they're still there on coming back from a record.
- Add and edit open a panel over the page. Each row has edit and delete.
- An organization's page shows its details, contacts and deals. A contact's shows their details, organization, deals and timeline. A deal's shows its details, organization, main contact and timeline.
- Every record's details end with **Added by** and **Last changed by**. The tables don't show them.

Deleting asks first, names the record, and gives the numbers affected:

| Deleting | Also deletes | Keeps |
|---|---|---|
| Organization | Nothing | Its contacts and deals, with no organization |
| Contact | Activities logged on them | Their deals, with no main contact |
| Deal | Its activities and stage changes | Its organization and contact |
