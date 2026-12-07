import { cn } from "cn";
import { Loaded } from "@/components/loaded";
import { PageHead, Panel } from "@/components/page";
import { EntryIcon } from "@/crm/activities/entry-icon";
import { SubjectLink } from "@/crm/activities/subject-link";
import { type Entry, useDashboard } from "@/crm/api";
import { FollowUps } from "@/crm/dashboard/follow-ups";
import { FunnelChart } from "@/crm/dashboard/funnel-chart";
import { MonthsChart } from "@/crm/dashboard/months-chart";
import { OpenPipeline } from "@/crm/dashboard/open-pipeline";
import { showDate, showDay, today } from "@/lib/dates";
import { total } from "@/lib/money";
import { shownBy } from "@/lib/people";

export function DashboardPage() {
  const query = useDashboard();
  return (
    <>
      <PageHead title="Dashboard">
        <p className="pt-2.5 text-muted-foreground">{showDate(today())}</p>
      </PageHead>
      <Loaded query={query}>
        {(dashboard) => {
          const month = dashboard.months.at(-1)!;
          const revenue = total(month.revenue_cents);
          return (
            <div className="grid gap-5">
              <Panel className="grid grid-cols-[248px_minmax(0,1fr)] gap-8 px-7 pt-7 pb-5">
                <dl className="flex flex-col justify-between pb-5">
                  <Headline label="Revenue won this month" figure={revenue} large />
                  <Headline label="Deals won this month" figure={String(month.deals_won)} />
                  <Headline label="Open pipeline" figure={total(dashboard.open_value_cents)} />
                  <Headline label="Expected revenue" figure={total(dashboard.open_expected_cents)} />
                </dl>
                <div className="min-w-0">
                  <MonthsChart months={dashboard.months} />
                </div>
              </Panel>
              <div className="grid grid-cols-2 gap-5">
                <FollowUps followUps={dashboard.follow_ups} />
                <div className="grid grid-rows-[auto_1fr] gap-5">
                  <OpenPipeline stages={dashboard.stages} />
                  <Panel>
                    <FunnelChart funnel={dashboard.funnel} />
                  </Panel>
                </div>
              </div>
              <RecentActivity entries={dashboard.recent_activity} />
            </div>
          );
        }}
      </Loaded>
    </>
  );
}

function Headline({ label, figure, large }: { label: string; figure: string; large?: boolean }) {
  // A large amount still has to fit beside the chart.
  const size = large && figure.length < 9 ? "text-5xl leading-[60px] tracking-[-0.07em]" : "text-[28px] leading-9 tracking-tighter";
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("font-mono font-semibold", size)}>{figure}</dd>
    </div>
  );
}

function RecentActivity({ entries }: { entries: Entry[] }) {
  return (
    <Panel title="Recent activity">
      <ul aria-label="Recent activity">
        {entries.map((entry) => (
          <li key={`${entry.kind} ${entry.id}`} className="flex items-center gap-3 py-2">
            <EntryIcon entry={entry} />
            <div className="grid min-w-0 flex-1 grid-cols-2 gap-6">
              <div className="min-w-0">
                <p className="line-clamp-2 wrap-anywhere">{entry.description}</p>
                <p className="text-[13px] text-muted-foreground">{shownBy(entry.by_name)}</p>
              </div>
              <SubjectLink on={entry} />
            </div>
            <time dateTime={entry.at} className="w-24 text-right font-mono text-xs text-muted-foreground">
              {showDay(entry.at)}
            </time>
          </li>
        ))}
      </ul>
      {!entries.length && <p className="text-muted-foreground">Nothing yet. Log an activity on a contact or deal.</p>}
    </Panel>
  );
}
