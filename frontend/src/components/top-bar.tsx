import type { ReactNode } from "react";

/** Above every page, staying at the top while the page scrolls: search on the left, the user's menu on the right. */
export function TopBar({ search, menu }: { search: ReactNode; menu?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 -mx-8 mb-2 flex items-center justify-between gap-6 bg-page px-8 py-4">
      {search}
      {menu}
    </header>
  );
}
