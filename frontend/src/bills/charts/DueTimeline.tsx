import { addDays, format, parseISO } from "date-fns";
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis, type BarShapeProps } from "recharts";

import { ChartTooltip } from "../../components/charts/ChartTooltip";
import { MONTH_CHART, MUTED_AXIS_TEXT, centsAxis } from "../../components/charts/monthColumns";
import { useSize } from "../../components/charts/useSize";
import { formatDate, formatShortDate } from "../../lib/dates";
import { price } from "../../lib/money";
import { plural } from "../../lib/words";
import { CategoryLabel, categoryStyle } from "../../components/charts/categories";
import type { DueBill } from "../queries";
import { StackSegment, stackScale } from "../../components/charts/StackSegment";

const DAYS = 31;
const WEEK = 7;
const MARGIN = { top: 16, right: MONTH_CHART.axisWidth, bottom: 24 };
const AXIS_PADDING = { left: 18, right: 6 };
const BAR_WIDTH = 6;

export type DueDay = { day: number; date: string; bills: DueBill[] };

export function dueDays(bills: DueBill[], today: string): DueDay[] {
  const start = parseISO(today);
  return Array.from({ length: DAYS }, (_, day) => {
    const date = format(addDays(start, day), "yyyy-MM-dd");
    return { day, date, bills: bills.filter((bill) => bill.due_date === date) };
  });
}

function BillLabel({ bill }: { bill: DueBill }) {
  return (
    <>
      <span className="block">
        {bill.supplier} {bill.bill_number}
      </span>
      <span className="block text-ink">
        <CategoryLabel category={bill.category} />
      </span>
    </>
  );
}

type TipProps = { active?: boolean; payload?: { name?: string | number; payload: DueDay }[] };

function Tip({ active, payload }: TipProps) {
  const item = payload?.[0];
  const bill = item?.payload.bills[Number(item.name)];
  if (!active || !bill) return null;
  return <ChartTooltip value={price(bill.total_cents)} label={<BillLabel bill={bill} />} />;
}

function DueTable({ bills }: { bills: DueBill[] }) {
  return (
    <table className="sr-only">
      <caption>Bills due in the next 30 days</caption>
      <thead>
        <tr>
          <th scope="col">Due date</th>
          <th scope="col">Supplier</th>
          <th scope="col">Bill number</th>
          <th scope="col">Category</th>
          <th scope="col">Total</th>
        </tr>
      </thead>
      <tbody>
        {bills.map((bill) => (
          <tr key={bill.id}>
            <td>{formatDate(bill.due_date)}</td>
            <th scope="row">{bill.supplier}</th>
            <td>{bill.bill_number}</td>
            <td>{categoryStyle(bill.category).label}</td>
            <td>{price(bill.total_cents)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function DueTimeline({ bills, today }: { bills: DueBill[]; today: string }) {
  const { ref, size } = useSize();
  const days = dueDays(bills, today);
  const layers = Math.max(...days.map((day) => day.bills.length));
  const plotHeight = size.height - MARGIN.top - MARGIN.bottom;
  const { top, drawn } = stackScale(
    days.map((day) => day.bills.map((bill) => bill.total_cents)),
    plotHeight,
  );
  const ticks = days.filter((day) => day.day % WEEK === 0).map((day) => day.day);
  const lastDay = days[DAYS - 1].date;

  function layerShape(layer: number) {
    return function Segment(bar: BarShapeProps) {
      const day = bar.payload as DueDay;
      const bill = day.bills[layer];
      if (!bill) return null;
      return (
        <StackSegment
          bar={bar}
          fill={categoryStyle(bill.category).fill}
          onAnother={layer > 0}
          onTop={layer === day.bills.length - 1}
        />
      );
    };
  }

  return (
    <>
      <div
        ref={ref}
        role="img"
        aria-label={`${plural(bills.length, "bill")} due from today to ${formatDate(lastDay)}, each at its due date`}
        className="min-h-0 flex-1"
      >
        {size.width > 0 && size.height > 0 && (
          <BarChart
            width={size.width}
            height={size.height}
            data={days}
            margin={{ top: MARGIN.top, right: 0, bottom: 0, left: 0 }}
          >
            <CartesianGrid vertical={false} stroke="var(--color-grid)" horizontalValues={[top / 2, top]} />
            <XAxis
              dataKey="day"
              padding={AXIS_PADDING}
              ticks={ticks}
              interval={0}
              tickFormatter={(day: number) => (day === 0 ? "Today" : formatShortDate(days[day].date))}
              axisLine={false}
              tickLine={false}
              tick={MUTED_AXIS_TEXT}
              height={MARGIN.bottom}
            />
            <YAxis
              orientation="right"
              width={MARGIN.right}
              domain={[0, top]}
              ticks={[top / 2, top]}
              tickFormatter={centsAxis}
              axisLine={false}
              tickLine={false}
              tick={MUTED_AXIS_TEXT}
            />
            <Tooltip shared={false} content={<Tip />} cursor={false} />
            {Array.from({ length: layers }, (_, layer) => (
              <Bar
                key={layer}
                name={String(layer)}
                dataKey={(day: DueDay) => drawn(day.bills[layer]?.total_cents ?? 0)}
                stackId="due"
                barSize={BAR_WIDTH}
                isAnimationActive={false}
                shape={layerShape(layer)}
              />
            ))}
          </BarChart>
        )}
      </div>
      <DueTable bills={bills} />
    </>
  );
}
