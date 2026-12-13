"""The Copilot's routes: whether it's set up, and the loop of model and tools for one question (I1 to I21).

POST /copilot/chat takes the whole conversation from the sidebar and returns only what it
added, so nothing is kept on the backend (I7). For each tool call the model asks for, the
kind comes from tools.py and nowhere else (I10): a read runs, a blocked or unknown tool is
refused, and a confirm tool stops the loop with a card until the person decides (I15).
"""

import json
import uuid
from typing import Any

from fastapi import APIRouter, HTTPException, Request

from accountable import api
from accountable.copilot import openrouter, prompt, run, schemas, tools
from accountable.copilot.schemas import Answer, Question, ToolCall, ToolReply

router = APIRouter(prefix="/copilot")

MAX_CALLS = 10
MAX_CONVERSATION = 1_000_000
CANCELLED = "The person cancelled this change."
ALREADY_ANSWERED = "That change has already been answered."
ASK_FIRST = "Ask a question first."
UNREADABLE = "The tool's arguments couldn't be read."
NOT_ANSWERED = "Not answered."
STOPPED = "I couldn't finish within 10 steps, so here's what I found so far. "
PAGES = {
    "organization_id": "/organizations/",
    "contact_id": "/contacts/",
    "deal_id": "/deals/",
    "product_id": "/products/",
    "quote_id": "/quotes/",
    "invoice_id": "/invoices/",
    "bill_id": "/bills/",
}
UNREADABLE_KEY = "_unreadable"


@router.get("")
def status(request: Request) -> schemas.Status:
    copilot = request.app.state.copilot
    return schemas.Status(available=copilot is not None, model=copilot.model if copilot else None)


@router.post("/chat")
async def chat(body: schemas.Chat, request: Request, today: api.Today) -> schemas.ChatReply:
    copilot = request.app.state.copilot
    if copilot is None:
        raise HTTPException(503, openrouter.NOT_SET_UP)
    if len(await request.body()) > MAX_CONVERSATION:
        raise HTTPException(422, openrouter.TOO_LONG)

    conversation: list[schemas.Message] = list(body.messages)
    added: list[schemas.Message] = []
    changed = False

    def add(message: schemas.Message) -> None:
        conversation.append(message)
        added.append(message)

    if body.decision is None:
        if not isinstance(conversation[-1], Question):
            raise HTTPException(422, ASK_FIRST)
    else:
        call = _first_open_call(conversation)
        tool = tools.find(call.name) if call else None
        if call is None or tool is None or call.id != body.decision.tool_call_id or tool.kind != "confirm":
            raise HTTPException(409, ALREADY_ANSWERED)
        if body.decision.confirmed:
            reply = await _ran(request, tool, call)
            changed = reply.chip == "done"
            add(reply)
        else:
            add(ToolReply(role="tool", tool_call_id=call.id, chip="cancelled", content=CANCELLED))

    while True:
        pending = await _answer_open_calls(request, conversation, add)
        if pending is not None:
            return schemas.ChatReply(messages=added, pending=pending, changed=changed)
        used = _calls_since_question(conversation)
        at_limit = used >= MAX_CALLS
        message = await openrouter.complete(
            copilot,
            [prompt.system(today), *_for_the_model(conversation)],
            _tool_specs(request),
            tool_choice="none" if at_limit else "auto",
        )
        answer = _answer(message, MAX_CALLS - used)
        if at_limit:
            answer = Answer(role="assistant", content=STOPPED + answer.content, tool_calls=[])
        add(answer)
        if not answer.tool_calls:
            return schemas.ChatReply(messages=added, pending=None, changed=changed)


# --- Tool calls ---


async def _answer_open_calls(request: Request, conversation: list[schemas.Message], add) -> schemas.Pending | None:
    """Answers each open call of the last answer in order, stopping at a change to confirm."""
    while (call := _first_open_call(conversation)) is not None:
        tool = tools.find(call.name)
        if tool is None:
            add(ToolReply(role="tool", tool_call_id=call.id, chip="blocked", content=tools.UNKNOWN))
        elif tool.kind == "blocked":
            add(ToolReply(role="tool", tool_call_id=call.id, chip="blocked", content=tool.refusal))
        elif UNREADABLE_KEY in call.arguments:
            add(ToolReply(role="tool", tool_call_id=call.id, chip="failed", content=UNREADABLE))
        elif tool.kind == "read":
            add(await _ran(request, tool, call))
        else:
            card = await run.card(request, tool, call.arguments)
            fields = [schemas.CardField(name=field.name, now=field.now, after=field.after) for field in card.fields]
            return schemas.Pending(tool_call_id=call.id, label=tool.label, summary=card.summary, fields=fields)
    return None


async def _ran(request: Request, tool: tools.Tool, call: ToolCall) -> ToolReply:
    reply = await run.run(request, tool, call.arguments)
    if reply.ok:
        return ToolReply(role="tool", tool_call_id=call.id, chip="done", content=run.for_the_model(reply))
    return ToolReply(role="tool", tool_call_id=call.id, chip="failed", content=run.refusal_words(reply))


def _first_open_call(conversation: list[schemas.Message]) -> ToolCall | None:
    """The first call of the conversation's last answer that has no reply yet, if the last
    question has been answered with tool calls at all."""
    replied: set[str] = set()
    for message in reversed(conversation):
        if isinstance(message, ToolReply):
            replied.add(message.tool_call_id)
        elif isinstance(message, Answer):
            return next((call for call in message.tool_calls if call.id not in replied), None)
        else:
            return None
    return None


def _calls_since_question(conversation: list[schemas.Message]) -> int:
    count = 0
    for message in reversed(conversation):
        if isinstance(message, Question):
            break
        if isinstance(message, Answer):
            count += len(message.tool_calls)
    return count


# --- Talking to the model ---


def _tool_specs(request: Request) -> list[dict[str, Any]]:
    return [
        {
            "type": "function",
            "function": {
                "name": tool.name,
                "description": _description(tool),
                "parameters": run.arguments_schema(request.app, tool),
            },
        }
        for tool in tools.TOOLS.values()
    ]


def _description(tool: tools.Tool) -> str:
    if tool.kind == "confirm":
        return f"{tool.description} The person confirms the change before it happens."
    if tool.kind == "blocked":
        return f"{tool.description} Blocked: always refused, so tell the person where in the app to do it."
    return tool.description


def _for_the_model(conversation: list[schemas.Message]) -> list[dict[str, Any]]:
    """The conversation in OpenAI's shape, which OpenRouter takes. A call left without a reply,
    such as a card the person never answered before asking something else, is given one."""
    replied = {message.tool_call_id for message in conversation if isinstance(message, ToolReply)}
    sent: list[dict[str, Any]] = []
    for message in conversation:
        if isinstance(message, Question):
            sent.append({"role": "user", "content": message.content})
        elif isinstance(message, ToolReply):
            sent.append({"role": "tool", "tool_call_id": message.tool_call_id, "content": message.content})
        else:
            sent.append(_assistant(message))
            sent += [
                {"role": "tool", "tool_call_id": call.id, "content": NOT_ANSWERED}
                for call in message.tool_calls
                if call.id not in replied and message is not conversation[-1]
            ]
    return sent


def _assistant(answer: Answer) -> dict[str, Any]:
    if not answer.tool_calls:
        return {"role": "assistant", "content": answer.content}
    calls = [
        {"id": call.id, "type": "function", "function": {"name": call.name, "arguments": json.dumps(call.arguments)}}
        for call in answer.tool_calls
    ]
    return {"role": "assistant", "content": answer.content or None, "tool_calls": calls}


def _answer(message: dict[str, Any], room: int) -> Answer:
    """The model's message as an answer, with at most `room` tool calls, each named for the sidebar."""
    content = message.get("content")
    calls = [_call(raw) for raw in message.get("tool_calls") or [] if isinstance(raw, dict)]
    return Answer(role="assistant", content=content if isinstance(content, str) else "", tool_calls=calls[:room])


def _call(raw: dict[str, Any]) -> ToolCall:
    found = raw.get("function")
    function: dict[str, Any] = found if isinstance(found, dict) else {}
    name = str(function.get("name") or "unknown")[:200]
    arguments = _arguments(function.get("arguments"))
    tool = tools.find(name)
    return ToolCall(
        id=str(raw.get("id") or f"call_{uuid.uuid4().hex}")[:200],
        name=name,
        arguments=arguments,
        label=tool.label if tool else name,
        kind=tool.kind if tool else "blocked",
        link=_link(tool, arguments),
    )


def _arguments(raw: Any) -> dict[str, Any]:
    if isinstance(raw, dict):
        return raw
    try:
        parsed = json.loads(raw or "{}")
    except (TypeError, ValueError):
        return {UNREADABLE_KEY: True}
    return parsed if isinstance(parsed, dict) else {UNREADABLE_KEY: True}


def _link(tool: tools.Tool | None, arguments: dict[str, Any]) -> str | None:
    if tool is None or tool.kind == "blocked":
        return None
    names = [name for name in run.path_names(tool) if name in PAGES]
    if len(names) != 1 or not isinstance(arguments.get(names[0]), int):
        return None
    return f"{PAGES[names[0]]}{arguments[names[0]]}"
