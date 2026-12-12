import { Chip } from "../components/Chip";
import type { ShowsAs } from "./queries";
import { shownAs } from "./status";

export function InvoiceChip({ shows, onPage }: { shows: ShowsAs; onPage?: boolean }) {
  const { label, tone } = shownAs(shows);
  return <Chip tone={onPage && tone === "quiet" ? "quietOnPage" : tone}>{label}</Chip>;
}
