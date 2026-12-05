import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type Option = { id: number; name: string; detail?: string | null };

const SHOWN = 20;

/** Chooses a linked record by typing part of its name. Shows only the closest matches, as there can be 1,000. */
export function RecordPicker({
  id,
  options,
  value,
  onChange,
}: {
  id: string;
  options: Option[];
  value: number | null;
  onChange: (id: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const text = search.trim().toLowerCase();
  const matches = options.filter((option) => `${option.name} ${option.detail ?? ""}`.toLowerCase().includes(text));
  const starts = (option: Option) => option.name.toLowerCase().startsWith(text);
  const closest = [...matches.filter(starts), ...matches.filter((option) => !starts(option))].slice(0, SHOWN);

  function choose(id: number | null) {
    onChange(id);
    setOpen(false);
    setSearch("");
  }

  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between border-input bg-transparent font-normal"
        >
          <span className="truncate">{options.find((option) => option.id === value)?.name ?? "None"}</span>
          <ChevronDown className="opacity-50" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Search by name" value={search} onValueChange={setSearch} />
          <CommandList className="p-1">
            {!text && <CommandItem onSelect={() => choose(null)}>None</CommandItem>}
            {closest.map((option) => (
              <CommandItem key={option.id} value={String(option.id)} onSelect={() => choose(option.id)}>
                <span className="truncate">{option.name}</span>
                <span className="ml-auto truncate text-muted-foreground">{option.detail}</span>
              </CommandItem>
            ))}
            {text && !matches.length && <p className="px-2 py-1.5 text-muted-foreground">No matches</p>}
            {matches.length > SHOWN && <p className="px-2 py-1.5 text-muted-foreground">Type more of the name to see others</p>}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
