import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Dashboard } from "@/crm/api";
import { ChartTip, ChartWithTable } from "@/crm/dashboard/chart-with-table";
import { total } from "@/lib/money";

/** The value that reached each stage, from New to Won. */
export function FunnelChart({ funnel }: { funnel: Dashboard["funnel"] }) {
  return (
    <ChartWithTable
      title="Sales funnel"
      headings={["Stage", "Value that reached it"]}
      rows={funnel.map(({ stage, value_cents }) => [stage, total(value_cents)])}
    >
      <ResponsiveContainer width="100%" height={255}>
        <BarChart data={funnel} layout="vertical" margin={{ top: 0, right: 92, bottom: 0, left: 0 }} title="Value that reached each stage">
          <XAxis type="number" hide domain={[0, "dataMax"]} />
          <YAxis
            type="category"
            dataKey="stage"
            width={92}
            tickLine={false}
            axisLine={false}
            tick={({ y, payload }) => (
              <text x={0} y={Number(y) + 5} fontSize={14} fill="var(--color-midnight)">
                {payload.value}
              </text>
            )}
          />
          <Tooltip
            cursor={{ fill: "var(--color-page)", stroke: "none" }}
            isAnimationActive={false}
            content={({ payload }) => {
              const row = payload?.[0]?.payload as Dashboard["funnel"][number] | undefined;
              return row && <ChartTip rows={[[total(row.value_cents), `reached ${row.stage}`]]} />;
            }}
          />
          <Bar dataKey="value_cents" fill="var(--color-sea-green)" barSize={24} radius={[0, 4, 4, 0]} isAnimationActive={false}>
            <LabelList
              dataKey="value_cents"
              position="right"
              offset={10}
              formatter={(cents) => total(Number(cents))}
              style={{ fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 600, fill: "var(--color-midnight)" }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartWithTable>
  );
}
