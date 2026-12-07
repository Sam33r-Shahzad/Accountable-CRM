import { LogOut } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/lib/auth";
import { initials, type Person, shownName } from "@/lib/people";

/** The signed-in person's initials, opening a menu with who they are and signing out. */
export function UserMenu({ user }: { user: Person }) {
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
        <DropdownMenuItem onSelect={() => signOut()}>
          <LogOut aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
