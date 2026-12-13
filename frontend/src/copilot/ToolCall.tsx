import { ChevronRight, Wrench } from "lucide-react";
import { Collapsible } from "radix-ui";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";

import { Chip, type ChipTone } from "../components/Chip";
import type { ToolCall as Call, ToolChip } from "./queries";

export const SHOWN_CHARACTERS = 2000;

const CHIPS: Record<ToolChip | "waiting", { word: string; tone: ChipTone }> = {
  done: { word: "Done", tone: "seaGreen" },
  waiting: { word: "Waiting for you", tone: "marigold" },
  cancelled: { word: "Cancelled", tone: "bare" },
  blocked: { word: "Blocked", tone: "alert" },
  failed: { word: "Failed", tone: "coral" },
};

type Props = {
  call: Call;
  /** How the call ended, or "waiting" while its card waits for the person. */
  chip: ToolChip | "waiting";
  /** What came back, once it has. */
  reply?: string;
  children?: ReactNode;
};

/** One tool the Copilot called: its plain name and chip, opening to what it was asked and what came back (I13). */
export function ToolCall({ call, chip, reply, children }: Props) {
  const [open, setOpen] = useState(false);
  const label = call.label ?? call.name;
  const { word, tone } = CHIPS[chip];
  const refused = reply !== undefined && (chip === "blocked" || chip === "failed");
  return (
    <Collapsible.Root open={open} onOpenChange={setOpen} className="text-[13px] leading-[18px] text-muted">
      <div className="flex min-h-7 items-center gap-2">
        <Wrench size={14} strokeWidth={1.75} className="flex-none" aria-hidden="true" />
        {call.link ? (
          <Link to={call.link} className="link truncate">
            {label}
          </Link>
        ) : (
          <span className="truncate">{label}</span>
        )}
        <Chip tone={tone}>{word}</Chip>
        <Collapsible.Trigger className="icon-btn ml-auto size-7" aria-label={`Show what ${label} was asked`}>
          <ChevronRight
            size={16}
            strokeWidth={1.75}
            aria-hidden="true"
            className={`motion-safe:transition-transform ${open ? "rotate-90" : ""}`}
          />
        </Collapsible.Trigger>
      </div>
      {refused && <p className="mt-0.5 mb-1 text-[14px] leading-5 text-ink">{reply}</p>}
      <Collapsible.Content className="mt-1 mb-2 flex flex-col gap-2">
        <Shown title="Asked" text={JSON.stringify(call.arguments, null, 2)} />
        {reply !== undefined && <Shown title="Came back" text={formatted(reply)} />}
      </Collapsible.Content>
      {children}
    </Collapsible.Root>
  );
}

function Shown({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <div className="mb-1 font-semibold">{title}</div>
      <pre className="overflow-x-auto rounded-control bg-page p-2.5 font-mono text-[13px] leading-[18px] whitespace-pre text-ink">
        {cut(text)}
      </pre>
    </div>
  );
}

function formatted(reply: string) {
  try {
    return JSON.stringify(JSON.parse(reply), null, 2);
  } catch {
    return reply;
  }
}

export function cut(text: string) {
  return text.length > SHOWN_CHARACTERS
    ? `${text.slice(0, SHOWN_CHARACTERS)}\n(cut: longer than 2,000 characters)`
    : text;
}
