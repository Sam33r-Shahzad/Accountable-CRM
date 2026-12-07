import type { ReactNode } from "react";

export function TopBar({ search, menu }: { search: ReactNode; menu?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 -mx-8 mb-2 flex items-center justify-between gap-6 bg-page px-8 py-4">
      {search}
      {menu}
    </header>
  );
}
