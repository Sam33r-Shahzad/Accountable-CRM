import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Command, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";
import { Command as CommandPrimitive } from "cmdk";
import { foundNothing, KINDS, useSearch } from "@/crm/search/search";

/** Whether a key press belongs to something being typed in, so "/" there is just a slash. */
const typingIn = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

/** Finds any organization, contact or deal by part of its name, and opens it. */
export function SearchBox() {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { results, searching, error } = useSearch(text);
  const typed = text.trim();

  useEffect(() => {
    function jumpToSearch(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey || typingIn(event.target)) return;
      event.preventDefault();
      input.current?.focus();
    }
    document.addEventListener("keydown", jumpToSearch);
    return () => document.removeEventListener("keydown", jumpToSearch);
  }, []);

  function openRecord(path: string) {
    navigate(path);
    setText("");
    setOpen(false);
    input.current?.blur();
  }

  return (
    <Command
      shouldFilter={false}
      label="Search"
      className="relative w-[420px] overflow-visible bg-transparent"
      onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
    >
      <div className="flex h-10 items-center gap-2 rounded-lg bg-panel px-3 focus-within:ring-2 focus-within:ring-ring">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <CommandPrimitive.Input
          ref={input}
          aria-label="Search"
          placeholder="Search organizations, contacts, deals"
          value={text}
          onValueChange={(value) => {
            setText(value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          className="h-full w-full bg-transparent outline-hidden placeholder:text-muted-foreground"
        />
        <kbd className="rounded border px-1.5 font-mono text-xs text-muted-foreground" aria-hidden>
          /
        </kbd>
      </div>
      {open && typed && (
        <CommandList
          label="Search results"
          // A click on a result happens before the box loses focus, so the list stays until then.
          onMouseDown={(event) => event.preventDefault()}
          className="absolute top-12 right-0 left-0 z-40 max-h-[420px] rounded-xl bg-popover p-1 text-popover-foreground shadow-lg"
        >
          {error ? (
            <p role="alert" className="px-2 py-1.5 text-coral-text">
              {error.message}
            </p>
          ) : !results || (searching && foundNothing(results)) ? (
            <p className="px-2 py-1.5 text-muted-foreground">Searching…</p>
          ) : foundNothing(results) ? (
            <p className="px-2 py-1.5 text-muted-foreground">Nothing matches “{typed}”</p>
          ) : (
            KINDS.map(
              ({ kind, heading, path }) =>
                results[kind].length > 0 && (
                  <CommandGroup key={kind} heading={heading}>
                    {results[kind].map((found) => (
                      <CommandItem key={found.id} value={`${kind}-${found.id}`} onSelect={() => openRecord(`${path}/${found.id}`)}>
                        <span className="truncate">{found.name}</span>
                        {found.organization_name && (
                          <span className="ml-auto truncate text-muted-foreground">{found.organization_name}</span>
                        )}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                ),
            )
          )}
        </CommandList>
      )}
    </Command>
  );
}
