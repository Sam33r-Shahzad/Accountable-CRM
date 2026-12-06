import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Panel } from "@/components/page";
import { Button } from "@/components/ui/button";

/** Shows data from the API, or that it's loading, or what went wrong. */
export function Loaded<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return children(query.data);
  if (query.isError) {
    return (
      <Panel>
        <p role="alert" className="mb-4">
          {query.error.message}
        </p>
        <Button variant="secondary" onClick={() => query.refetch()}>
          Try again
        </Button>
      </Panel>
    );
  }
  return (
    // Hidden at first, so it doesn't flash when the data arrives quickly.
    <div role="status" className="animate-in rounded-2xl bg-panel p-6 text-muted-foreground delay-300 duration-200 fill-mode-both fade-in">
      Loading
    </div>
  );
}
