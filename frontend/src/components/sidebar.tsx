import type { LucideIcon } from "lucide-react";
import { NavLink } from "react-router";
import { ModeSwitch } from "@/components/mode-switch";

export type Section = { name: string; path: string; icon: LucideIcon };

// The sidebar is Midnight in both modes, so its colors are fixed.
export function Sidebar({ sections }: { sections: Section[] }) {
  return (
    <aside className="min-h-screen bg-midnight px-4 text-sea-mist">
      <div className="sticky top-0 flex h-screen flex-col py-7">
        <p className="mb-7 px-3 text-xl font-bold tracking-tight text-white">Accountable</p>
        <nav aria-label="Sections" className="grid gap-1">
          {sections.map(({ name, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              className="flex items-center gap-3 rounded-[10px] px-3 py-2.5 font-medium hover:bg-white/10 aria-[current=page]:bg-white aria-[current=page]:text-midnight"
            >
              <Icon className="size-[18px]" strokeWidth={1.8} aria-hidden />
              {name}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto">
          <ModeSwitch />
        </div>
      </div>
    </aside>
  );
}
