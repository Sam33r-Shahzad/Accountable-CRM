import { cn } from "cn";
import { ChevronLeft } from "lucide-react";
import { type ReactNode, useEffect } from "react";
import { Link, useLocation } from "react-router";

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  useEffect(() => {
    document.title = title === "Dashboard" ? "Accountable" : `${title} | Accountable`;
  }, [title]);
  return (
    <header className="mb-6 flex min-h-9 items-center justify-between gap-6">
      <h1 className="min-w-0 text-[28px] leading-9 font-semibold tracking-tight wrap-anywhere">{title}</h1>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </header>
  );
}

export function Panel({ title, className, children }: { title?: string; className?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={cn("min-w-0 rounded-2xl bg-white px-6 pt-5 pb-6", className)}>
      {title && <h2 className="mb-4 text-base font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

/** Opens a record. The record's page can then go back to this one as it was, with its search and sorting. */
export function RecordLink({ to, main, children }: { to: string; main?: boolean; children: ReactNode }) {
  const { pathname, search } = useLocation();
  return (
    <Link
      to={to}
      state={{ from: pathname, search }}
      className={cn("wrap-anywhere hover:underline", main ? "font-semibold" : "text-cerulean-text")}
    >
      {children}
    </Link>
  );
}

/** Goes back to the list, with its search and sorting if that's where the record was opened from. */
export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  const { state } = useLocation();
  return (
    <Link
      to={to + (state?.from === to ? state.search : "")}
      className="mb-2 inline-flex items-center gap-1 text-muted-foreground hover:text-midnight"
    >
      <ChevronLeft className="size-4" aria-hidden />
      {children}
    </Link>
  );
}
