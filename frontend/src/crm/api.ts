import { useQuery } from "@tanstack/react-query";
import { request } from "@/lib/api";

export type Stage = "New" | "Qualified" | "Proposal" | "Negotiation" | "Won" | "Lost";
export type Status = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email";

/** Who added a record and who last changed it, by name, else email. Null for the sample data. */
export type Authors = { created_by_name: string | null; updated_by_name: string | null };

export type Organization = Authors & {
  id: number;
  name: string;
  website: string;
  industry: string;
  notes: string;
  contact_count: number;
  deal_count: number;
  open_deal_count: number;
};

export type Contact = Authors & {
  id: number;
  name: string;
  email: string;
  phone: string;
  job_title: string;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
  activity_count: number;
  deal_count: number;
};

export type Deal = Authors & {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  value_cents: number;
  probability: number;
  close_date: string;
  expected_close_date: string;
  position: number;
  activity_count: number;
  stage_change_count: number;
};

/** An activity or a stage change. */
export type Entry = {
  kind: "activity" | "stage_change";
  id: number;
  at: string;
  description: string;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  /** Who added the activity or made the stage change. Null for the sample data. */
  by_name: string | null;
  // Activities only
  type?: ActivityType;
  follow_up_date?: string | null;
  done?: boolean;
  // Stage changes only
  to_stage?: Stage;
};

const useList = <T>(kind: string) => useQuery({ queryKey: [kind], queryFn: () => request<T[]>("GET", kind) });

export const useOrganizations = () => useList<Organization>("organizations");
export const useContacts = () => useList<Contact>("contacts");
export const useDeals = () => useList<Deal>("deals");

const usePage = <T>(kind: string, id: string) => useQuery({ queryKey: [kind, id], queryFn: () => request<T>("GET", `${kind}/${id}`) });

export const useOrganization = (id: string) => usePage<Organization & { contacts: Contact[]; deals: Deal[] }>("organizations", id);
export const useContact = (id: string) => usePage<Contact & { deals: Deal[]; timeline: Entry[] }>("contacts", id);
export const useDeal = (id: string) => usePage<Deal & { timeline: Entry[] }>("deals", id);

export type Dashboard = {
  /** The last 12 months, such as "2026-12", oldest first. */
  months: { month: string; revenue_cents: number; deals_won: number }[];
  open_value_cents: number;
  open_expected_cents: number;
  stages: { stage: Stage; value_cents: number; expected_cents: number }[];
  funnel: { stage: Stage; value_cents: number }[];
  follow_ups: FollowUp[];
  recent_activity: Entry[];
};

export type FollowUp = Pick<Entry, "id" | "description" | "contact_id" | "contact_name" | "deal_id" | "deal_name"> & {
  follow_up_date: string;
};

export const useDashboard = () => useQuery({ queryKey: ["dashboard"], queryFn: () => request<Dashboard>("GET", "dashboard") });
