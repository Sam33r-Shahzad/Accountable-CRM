import { LoadFailed } from "../components/LoadFailed";
import { SidePanel } from "../components/RecordLayout";
import { EntryList } from "./EntryList";
import { useRecordEntries, type RecordKind } from "./queries";

type Props = {
  kind: RecordKind;
  id: number;
  heading?: boolean;
  enabled?: boolean;
};

function Entries({ kind, id, enabled }: Required<Pick<Props, "kind" | "id" | "enabled">>) {
  const entries = useRecordEntries(kind, id, enabled);
  if (entries.error && !entries.data) {
    return <LoadFailed error={entries.error} onRetry={() => void entries.refetch()} />;
  }
  if (!entries.data) return <p className="py-1 text-muted">Loading...</p>;
  return (
    <>
      <LoadFailed keeping error={entries.error} onRetry={() => void entries.refetch()} />
      {entries.data.length === 0 ? (
        <p className="py-1 text-muted">No entries.</p>
      ) : (
        <EntryList entries={entries.data} />
      )}
    </>
  );
}

export function AccountingPanel({ kind, id, heading = true, enabled = true }: Props) {
  const body = <Entries kind={kind} id={id} enabled={enabled} />;
  if (heading) return <SidePanel title="Accounting">{body}</SidePanel>;
  return (
    <section aria-label="Accounting" className="mt-2.5 mb-1.5">
      {body}
    </section>
  );
}
