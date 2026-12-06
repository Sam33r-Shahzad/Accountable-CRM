import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Dashboard } from "@/crm/api";
import { ChartTip, ChartWithTable } from "@/crm/dashboard/chart-with-table";
import { monthName } from "@/lib/dates";
import { total } from "@/lib/money";

const short = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact" });
const figure = { fontFamily: "var(--font-mono)", fontSize: 12, fill: "var(--color-muted-foreground)" };
const value = { ...figure, fontWeight: 600, fill: "var(--color-ink)" };
// The same on both charts, so their months line up.
const AXIS_WIDTH = 52;
const MARGIN = { top: 12, right: 8, bottom: 0, left: 0 };

/** Carries the line that marks a month in the chart above down to this one. */
const MonthLine = ({ x = 0, y = 0, width = 0, height = 0 }) => (
  <line x1={x + width / 2} x2={x + width / 2} y1={-40} y2={y + height} stroke="var(--color-input)" />
);

type Month = Dashboard["months"][number];

function Tip({ payload }: { payload?: readonly { payload?: Month }[] }) {
  const month = payload?.[0]?.payload;
  if (!month) return null;
  return (
    <ChartTip
      rows={[
        [total(month.revenue_cents), `won in ${monthName(month.month)} ${month.month.slice(0, 4)}`],
        [String(month.deals_won), month.deals_won === 1 ? "deal won" : "deals won"],
      ]}
    />
  );
}

/** Revenue as a line and deals won as bars, on one timeline. Pointing at a month highlights it in both. */
export function MonthsChart({ months }: { months: Month[] }) {
  const best = months.reduce((best, month) => (month.revenue_cents > best.revenue_cents ? month : best));
  const current = months.at(-1)!.month;
  return (
    <ChartWithTable
      title="Revenue won"
      headings={["Month", "Revenue won", "Deals won"]}
      rows={months.map((month) => [`${monthName(month.month)} ${month.month.slice(0, 4)}`, total(month.revenue_cents), month.deals_won])}
    >
      <ResponsiveContainer width="100%" height={236} className="[&_svg]:overflow-visible">
        <AreaChart data={months} syncId="months" margin={{ ...MARGIN, bottom: 4 }} title="Revenue won in each of the last 12 months">
          <CartesianGrid vertical={false} stroke="var(--color-grid)" />
          <XAxis dataKey="month" hide scale="band" />
          <YAxis
            width={AXIS_WIDTH}
            interval={0}
            tickFormatter={(cents) => short.format(cents / 100)}
            domain={[0, best.revenue_cents ? "auto" : 100_000]}
            tick={figure}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={<Tip />} cursor={{ stroke: "var(--color-input)" }} isAnimationActive={false} />
          <Area
            dataKey="revenue_cents"
            stroke="var(--color-cerulean)"
            strokeWidth={2.5}
            fill="var(--color-cerulean)"
            fillOpacity={0.1}
            activeDot={{ r: 5, stroke: "var(--color-panel)", strokeWidth: 2 }}
            isAnimationActive={false}
          />
          {best.revenue_cents > 0 && (
            <ReferenceDot
              x={best.month}
              y={best.revenue_cents}
              r={5}
              fill="var(--color-cerulean)"
              stroke="var(--color-panel)"
              strokeWidth={2}
              label={{ value: total(best.revenue_cents), position: "top", style: value }}
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
      <h2 className="mt-3 text-base font-semibold">Deals won</h2>
      <ResponsiveContainer width="100%" height={136} className="[&_svg]:overflow-visible">
        <BarChart data={months} syncId="months" margin={{ ...MARGIN, top: 24 }} title="Deals won in each of the last 12 months">
          <YAxis width={AXIS_WIDTH} domain={[0, "dataMax"]} tick={false} axisLine={false} tickLine={false} />
          <XAxis
            dataKey="month"
            height={38}
            interval={0}
            tickLine={false}
            axisLine={{ stroke: "var(--color-sea-mist)" }}
            tick={({ x, y, payload }) => (
              <text x={x} y={Number(y) + 10} textAnchor="middle" fontSize={12} fill="var(--color-muted-foreground)">
                {monthName(payload.value)}
                {payload.value === current && (
                  <tspan x={x} dy={15}>
                    so far
                  </tspan>
                )}
              </text>
            )}
          />
          {/* The line's tooltip already shows both figures. */}
          <Tooltip content={() => null} cursor={<MonthLine />} />
          <Bar dataKey="deals_won" fill="var(--color-sea-green)" barSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
            <LabelList
              dataKey="deals_won"
              position="top"
              style={{ ...value, stroke: "var(--color-panel)", strokeWidth: 8, paintOrder: "stroke" }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartWithTable>
  );
}
