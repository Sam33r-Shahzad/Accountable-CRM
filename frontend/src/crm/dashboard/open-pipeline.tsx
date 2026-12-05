import { Panel } from "@/components/page";
import type { Dashboard } from "@/crm/api";
import { StageBadge } from "@/crm/deals/stage-badge";
import { STAGES } from "@/crm/deals/stages";
import { total } from "@/lib/money";

/** Value and expected revenue at each open stage. The figures are listed, so it needs no separate table. */
export function OpenPipeline({ stages }: { stages: Dashboard["stages"] }) {
  return (
    <Panel title="Open pipeline">
      <div aria-hidden className="mb-4 flex h-2 gap-0.5 overflow-hidden rounded">
        {stages
          .filter((row) => row.value_cents > 0)
          .map((row) => (
            <div
              key={row.stage}
              title={`${row.stage}: ${total(row.value_cents)}, ${total(row.expected_cents)} expected`}
              className="rounded-xs"
              style={{ flex: row.value_cents, background: STAGES[row.stage].color }}
            />
          ))}
      </div>
      <table className="w-full">
        <thead>
          <tr className="text-right text-muted-foreground *:pb-1 *:font-normal">
            <th scope="col" className="text-left">
              Stage
            </th>
            <th scope="col">Value</th>
            <th scope="col">Expected</th>
          </tr>
        </thead>
        <tbody>
          {stages.map((row) => (
            <tr key={row.stage} className="text-right font-mono text-[13px] *:py-2">
              <td className="text-left font-sans text-sm">
                <StageBadge stage={row.stage} />
              </td>
              <td>{total(row.value_cents)}</td>
              <td>{total(row.expected_cents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}
