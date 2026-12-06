import { type ReactNode, useState } from "react";

/** A chart, or the same figures as a table. */
export function ChartWithTable({
  title,
  headings,
  rows,
  children,
}: {
  title: string;
  headings: string[];
  rows: (string | number)[][];
  children: ReactNode;
}) {
  const [table, setTable] = useState(false);
  const action = table ? "Show chart" : "Show table";
  return (
    <>
      <div className="mb-4 flex min-h-7 items-center justify-between">
        <h2 className="text-base font-semibold">{title}</h2>
        <button
          type="button"
          aria-label={`${title}: ${action.toLowerCase()}`}
          className="-mr-2 rounded-lg px-2 py-1 text-[13px] text-muted-foreground hover:bg-page hover:text-ink"
          onClick={() => setTable(!table)}
        >
          {action}
        </button>
      </div>
      {table ? (
        <table className="w-full">
          <thead>
            <tr>
              {headings.map((heading) => (
                <th key={heading} scope="col" className="py-1.5 text-right font-medium text-muted-foreground first:text-left">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, ...figures]) => (
              <tr key={name} className="border-t border-grid">
                <td className="py-1.5">{name}</td>
                {figures.map((figure, column) => (
                  <td key={column} className="text-right font-mono text-[13px]">
                    {figure}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        children
      )}
    </>
  );
}

/** What charts show on hover: exact figures, each with what it is. */
export const ChartTip = ({ rows }: { rows: [figure: string, label: string][] }) => (
  <div className="rounded-lg bg-callout px-3 py-2 text-[13px] whitespace-nowrap text-callout-foreground">
    {rows.map(([figure, label]) => (
      <p key={label}>
        <span className="font-mono font-semibold">{figure}</span> {label}
      </p>
    ))}
  </div>
);
