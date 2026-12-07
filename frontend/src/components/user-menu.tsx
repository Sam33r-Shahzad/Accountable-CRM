import { LogOut } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/lib/auth";
import { chooseMode, currentMode, type Mode } from "@/lib/mode";
import { initials, type Person, shownName } from "@/lib/people";

const THEMES: { mode: Mode; label: string }[] = [
  { mode: "light", label: "Light" },
  { mode: "dark", label: "Dark" },
  { mode: "system", label: "System" },
];

/** The signed-in person's initials, opening a menu with who they are, the theme, and signing out. */
export function UserMenu({ user }: { user: Person }) {
  const [mode, setMode] = useState(currentMode);

  function choose(chosen: string) {
    const next = chosen as Mode;
    setMode(next);
    if (!chooseMode(next)) {
      const label = THEMES.find((theme) => theme.mode === next)!.label;
      toast(`${label} theme is on, but it can't be remembered because this browser blocks storage.`);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Menu for ${shownName(user)}`}
        className="grid size-10 shrink-0 place-items-center rounded-full bg-sea-green font-semibold text-midnight"
      >
        <span aria-hidden>{initials(user)}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="grid font-normal">
          {user.name && <span className="truncate font-semibold">{user.name}</span>}
          <span className="truncate text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={mode} onValueChange={choose} aria-label="Theme">
          {THEMES.map((theme) => (
            <DropdownMenuRadioItem key={theme.mode} value={theme.mode}>
              {theme.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => signOut()}>
          <LogOut aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
