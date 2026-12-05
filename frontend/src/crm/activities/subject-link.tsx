import { RecordLink } from "@/components/page";
import type { Entry } from "@/crm/api";

/** The contact or deal an activity is on. */
export const SubjectLink = ({ on }: { on: Pick<Entry, "contact_id" | "contact_name" | "deal_id" | "deal_name"> }) =>
  on.deal_id ? (
    <RecordLink to={`/deals/${on.deal_id}`}>{on.deal_name}</RecordLink>
  ) : (
    <RecordLink to={`/contacts/${on.contact_id}`}>{on.contact_name}</RecordLink>
  );
