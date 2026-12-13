import { X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, type FormEvent, type KeyboardEvent, type Ref } from "react";

import { PANEL_ID } from "./CopilotButton";
import { ConfirmCard } from "./ConfirmCard";
import { MAX_QUESTION, NOT_SET_UP, SENT_TO_OPENROUTER, type Answer, type Message, type ToolReply } from "./queries";
import { ToolCall } from "./ToolCall";
import type { useConversation } from "./useConversation";

export const EXAMPLES = [
  "Which deals close this month?",
  "Who owes us money and how late is it?",
  "What did we spend on software this year?",
];
export const EMPTY =
  "Ask about your deals, contacts, quotes, invoices, bills or books. I can also update CRM records once you confirm.";
export const CONFIRM_FIRST = "Confirm or cancel the change first.";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Whether this copy has a key: undefined while that's being read. */
  available: boolean | undefined;
  statusFailure?: { message: string; retry: () => void };
  conversation: ReturnType<typeof useConversation>;
  text: string;
  onText: (text: string) => void;
  boxRef: Ref<HTMLTextAreaElement>;
};

/**
 * The sidebar: a plain aside, not a dialog, so the page beside it can still be used (I2).
 * It stays mounted while closed, inert and out of sight, so what's typed in it stays.
 */
export function CopilotPanel({ open, onClose, available, statusFailure, conversation, text, onText, boxRef }: Props) {
  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && document.getElementById(PANEL_ID)?.contains(document.activeElement)) onClose();
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open, onClose]);

  return (
    <aside
      id={PANEL_ID}
      aria-label="Copilot"
      aria-hidden={!open}
      inert={!open}
      tabIndex={-1}
      className={`fixed top-[84px] right-4 bottom-4 z-30 flex w-[400px] max-w-[calc(100vw-32px)] flex-col rounded-panel bg-raised shadow-(--shadow-popover) duration-150 ease-out ${
        open
          ? "visible translate-x-0 opacity-100 transition-[opacity,translate]"
          : "invisible translate-x-4 opacity-0 transition-[opacity,translate,visibility]"
      }`}
    >
      <div className="flex flex-none items-center gap-2 px-5 pt-4 pb-3">
        <h2 className="text-base leading-6 font-semibold">Copilot</h2>
        {available && (
          <button type="button" className="btn btn-secondary ml-auto h-8 px-3" onClick={conversation.startOver}>
            New conversation
          </button>
        )}
        <button
          type="button"
          className={`icon-btn ${available ? "" : "ml-auto"}`}
          onClick={onClose}
          aria-label="Close Copilot"
        >
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      {statusFailure ? (
        <div role="alert" className="px-5">
          <p>{statusFailure.message}</p>
          <button type="button" className="btn btn-secondary mt-3" onClick={statusFailure.retry}>
            Try again
          </button>
        </div>
      ) : available === false ? (
        <p className="px-5 text-muted">{NOT_SET_UP}</p>
      ) : available ? (
        <>
          <Conversation conversation={conversation} />
          <QuestionBox conversation={conversation} text={text} onText={onText} boxRef={boxRef} />
        </>
      ) : null}
    </aside>
  );
}

function Conversation({ conversation }: { conversation: Props["conversation"] }) {
  const { messages, asking, working, failure, pending } = conversation;
  const scroller = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const empty = messages.length === 0 && !asking;

  useLayoutEffect(() => {
    const box = scroller.current;
    if (box && following.current) box.scrollTop = box.scrollHeight;
  }, [messages, asking, working, failure, pending]);

  function noteWhetherFollowing() {
    const box = scroller.current;
    if (box) following.current = box.scrollHeight - box.scrollTop - box.clientHeight < 24;
  }

  return (
    <div
      ref={scroller}
      onScroll={noteWhetherFollowing}
      role="log"
      aria-label="Conversation"
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 pb-3"
    >
      {empty ? (
        <div>
          <p className="text-muted">{EMPTY}</p>
          <div className="mt-4 flex flex-col items-start gap-2">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                className="btn btn-secondary h-auto min-h-9 py-1.5 text-left"
                onClick={() => conversation.ask(example)}
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      ) : (
        messages.map((message, index) => <Said key={index} message={message} conversation={conversation} />)
      )}
      {asking && <Bubble text={asking.content} />}
      {working && <p className="text-[13px] leading-[18px] text-muted">Working on it</p>}
      {failure && (
        <div role="alert">
          <p>{failure.message}</p>
          <button
            type="button"
            className="btn btn-secondary mt-2"
            onClick={failure.startOver ? conversation.startOver : conversation.tryAgain}
          >
            {failure.startOver ? "New conversation" : "Try again"}
          </button>
        </div>
      )}
    </div>
  );
}

function Said({ message, conversation }: { message: Message; conversation: Props["conversation"] }) {
  if (message.role === "user") return <Bubble text={message.content} />;
  if (message.role === "tool") return null;
  return <Answered answer={message} conversation={conversation} />;
}

function Bubble({ text }: { text: string }) {
  return <p className="max-w-[85%] self-end rounded-card bg-page px-3 py-2 break-words whitespace-pre-wrap">{text}</p>;
}

function Answered({ answer, conversation }: { answer: Answer; conversation: Props["conversation"] }) {
  const { messages, pending, deciding, decide } = conversation;
  const replies = new Map(
    messages
      .filter((message): message is ToolReply => message.role === "tool")
      .map((reply) => [reply.tool_call_id, reply]),
  );
  return (
    <>
      {answer.content && <p className="break-words whitespace-pre-wrap">{answer.content}</p>}
      {answer.tool_calls.length > 0 && (
        <ul aria-label="Tools used" className="flex flex-col">
          {answer.tool_calls.map((call) => {
            const reply = replies.get(call.id);
            const waiting = !reply && pending?.tool_call_id === call.id;
            if (!reply && !waiting) return null;
            return (
              <li key={call.id}>
                <ToolCall call={call} chip={reply ? reply.chip : "waiting"} reply={reply?.content}>
                  {waiting && pending && <ConfirmCard pending={pending} deciding={deciding} onDecide={decide} />}
                </ToolCall>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function QuestionBox({ conversation, text, onText, boxRef }: Omit<Props, "open" | "onClose" | "available">) {
  const { working, pending } = conversation;
  const blocked = working || pending !== null;
  const question = text.trim();

  function send(event?: FormEvent) {
    event?.preventDefault();
    if (blocked || !question) return;
    if (conversation.ask(question)) onText("");
  }

  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) send(event);
  }

  return (
    <form onSubmit={send} className="flex-none px-5 pt-2 pb-4">
      <textarea
        ref={boxRef}
        aria-label="Ask the Copilot"
        className="input max-h-40 min-h-[76px] resize-none"
        rows={3}
        maxLength={MAX_QUESTION}
        placeholder={pending ? CONFIRM_FIRST : "Ask a question"}
        value={text}
        onChange={(event) => onText(event.target.value)}
        onKeyDown={sendOnEnter}
      />
      <div className="mt-2 flex items-center gap-3 pr-14">
        <button type="submit" className="btn btn-primary" disabled={blocked || !question}>
          Send
        </button>
        <p className="text-[12px] leading-4 text-muted">{SENT_TO_OPENROUTER}</p>
      </div>
    </form>
  );
}
