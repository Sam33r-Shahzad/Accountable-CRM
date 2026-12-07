import type { ReactNode } from "react";

export function Details({ rows }: { rows: Record<string, ReactNode> }) {
  return (
    <dl className="grid gap-4">
      {Object.entries(rows).map(([label, value]) => (
        <div key={label}>
          <dt className="text-[13px] text-muted-foreground">{label}</dt>
          <dd className="wrap-anywhere whitespace-pre-line">{value || <span className="text-muted-foreground">None</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
