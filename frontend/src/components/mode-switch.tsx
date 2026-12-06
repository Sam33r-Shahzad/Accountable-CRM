import { cn } from "cn";
import { Moon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { applyMode, readMode, saveMode } from "@/lib/mode";

/** Turns dark mode on and off, for the sidebar, which is Midnight in both modes. */
export function ModeSwitch() {
  const [mode, setMode] = useState(readMode);
  const dark = mode === "dark";

  function toggle() {
    const next = dark ? "light" : "dark";
    applyMode(next);
    if (!saveMode(next)) toast(`${dark ? "Light" : "Dark"} mode is on, but it can't be remembered because this browser blocks storage.`);
    setMode(next);
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      onClick={toggle}
      className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 font-medium hover:bg-white/10"
    >
      <Moon className="size-[18px]" strokeWidth={1.8} aria-hidden />
      Dark mode
      <span className={cn("ml-auto flex h-5 w-9 items-center rounded-full p-0.5", dark ? "bg-sea-green" : "bg-white/25")} aria-hidden>
        <span className={cn("size-4 rounded-full transition-transform", dark ? "translate-x-4 bg-midnight" : "bg-white")} />
      </span>
    </button>
  );
}
