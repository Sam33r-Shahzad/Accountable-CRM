"""Running a tool through the app's own route, as the signed-in person (I9, I11, I14, I15).

A tool's call goes into the app itself, through httpx's ASGI transport, with the person's
own Authorization header, the Host the outer request came in on and its client address.
So the route meets the same trusted host check, token check, body limit, JSON check,
rules, write lock, posting and who-did-it as a request from a page, and grants nothing the
outer request didn't already have. The Copilot never opens a transaction itself.
"""

import json
from dataclasses import dataclass
from typing import Any
from urllib.parse import quote

import httpx
from fastapi import FastAPI, Request

from accountable.copilot.tools import Tool

MAX_ROWS = 25
MAX_REPLY = 8_000
CUT = "\n(cut: the reply was longer)"
LIST_TEXT = {
    "text": {
        "type": "string",
        "description": "Optional. Only rows whose name or number contains this, ignoring case.",
    }
}
NAMED_BY = ("name", "number", "bill_number")
LOOKUPS = {
    "organization_id": "/api/organizations/{}",
    "contact_id": "/api/contacts/{}",
    "main_contact_id": "/api/contacts/{}",
    "deal_id": "/api/deals/{}",
}
NOUNS = {
    "/api/organizations": "organization",
    "/api/contacts": "contact",
    "/api/deals": "deal",
    "/api/activities": "activity",
}


@dataclass(frozen=True)
class Reply:
    status: int
    body: Any

    @property
    def ok(self) -> bool:
        return 200 <= self.status < 300


@dataclass(frozen=True)
class Field:
    name: str
    now: str | None
    after: str


@dataclass(frozen=True)
class Card:
    summary: str
    fields: list[Field]


def path_names(tool: Tool) -> list[str]:
    return [part[1:-1] for part in tool.path.split("/") if part.startswith("{") and part.endswith("}")]


# --- What the model is told each tool takes, from the app's own OpenAPI document ---


def arguments_schema(app: FastAPI, tool: Tool) -> dict[str, Any]:
    """The JSON schema of a tool's arguments: its route's path and query parameters, its body's
    fields (only those it may send), and for a list the text that narrows it."""
    if tool.kind == "blocked":
        return {"type": "object", "properties": {"what": {"type": "string", "description": "What was asked for."}}}
    document = app.openapi()
    operation = document["paths"][tool.path][tool.method.lower()]
    properties: dict[str, Any] = {}
    required: list[str] = []
    for parameter in operation.get("parameters", []):
        properties[parameter["name"]] = _inline(parameter.get("schema", {}), document)
        if parameter.get("required"):
            required.append(parameter["name"])
    body = operation.get("requestBody", {}).get("content", {}).get("application/json", {}).get("schema")
    if body is not None:
        resolved = _inline(body, document)
        for name, schema in resolved.get("properties", {}).items():
            if name in tool.fixed or (tool.sends is not None and name not in tool.sends):
                continue
            properties[name] = schema
            if name in resolved.get("required", []):
                required.append(name)
    if tool.lists:
        properties |= LIST_TEXT
    return {"type": "object", "properties": properties, "required": required}


def _inline(schema: Any, document: dict[str, Any]) -> Any:
    """The schema with its $refs put in place and its titles dropped, which the model doesn't need."""
    if isinstance(schema, list):
        return [_inline(item, document) for item in schema]
    if not isinstance(schema, dict):
        return schema
    if "$ref" in schema:
        name = schema["$ref"].rsplit("/", 1)[-1]
        return _inline(document["components"]["schemas"][name], document)
    return {key: _inline(value, document) for key, value in schema.items() if key != "title"}


# --- Calling a route inside the app ---


async def call(request: Request, method: str, path: str, *, params: Any = None, body: Any = None) -> Reply:
    """One request to the app's own route, as the person who made `request`."""
    client = (request.client.host, request.client.port) if request.client else ("127.0.0.1", 0)
    # A route that breaks has already sent the app's own 500 by the time the error comes back
    # up, so that reply is kept and the tool shows Failed, rather than the whole chat failing (I14).
    transport = httpx.ASGITransport(app=request.app, client=client, raise_app_exceptions=False)
    host = request.headers.get("host", "localhost")
    headers = {"Authorization": request.headers.get("Authorization", "")}
    async with httpx.AsyncClient(transport=transport, base_url=f"{request.url.scheme}://{host}") as inner:
        reply = await inner.request(method, path, params=params, json=body, headers=headers)
    try:
        return Reply(reply.status_code, reply.json())
    except ValueError:
        return Reply(reply.status_code, {"detail": reply.text})


def split(tool: Tool, arguments: dict[str, Any]) -> tuple[str, dict[str, Any], dict[str, Any]]:
    """The route's path with its ids filled in, then its query parameters, then its body."""
    names = path_names(tool)
    path = tool.path
    for name in names:
        path = path.replace(f"{{{name}}}", quote(str(arguments.get(name, "")), safe=""))
    rest = {name: value for name, value in arguments.items() if name not in names and name != "text"}
    if tool.method == "GET":
        return path, {name: value for name, value in rest.items() if value is not None}, {}
    allowed = rest if tool.sends is None else {name: rest[name] for name in tool.sends if name in rest}
    return path, {}, {**allowed, **tool.fixed}


async def run(request: Request, tool: Tool, arguments: dict[str, Any]) -> Reply:
    path, params, body = split(tool, arguments)
    reply = await call(request, tool.method, path, params=params or None, body=body if tool.method != "GET" else None)
    if reply.ok and tool.lists and isinstance(reply.body, list):
        return Reply(reply.status, narrow(reply.body, arguments.get("text")))
    return reply


def narrow(rows: list[Any], text: Any) -> dict[str, Any]:
    """At most 25 rows, those whose name or number holds the text, ignoring case, and how many matched (I11)."""
    wanted = str(text).strip().casefold() if text else ""
    matched = [row for row in rows if not wanted or wanted in _names(row)]
    return {"rows": matched[:MAX_ROWS], "total_matched": len(matched), "shown": min(len(matched), MAX_ROWS)}


def _names(row: Any) -> str:
    if not isinstance(row, dict):
        return str(row).casefold()
    return " ".join(str(row[key]) for key in NAMED_BY if row.get(key) is not None).casefold()


def for_the_model(reply: Reply) -> str:
    """The reply as text, cut at 8,000 characters, saying so when it's cut (I11)."""
    text = json.dumps(reply.body, ensure_ascii=False, default=str)
    return text if len(text) <= MAX_REPLY else text[:MAX_REPLY] + CUT


def refusal_words(reply: Reply) -> str:
    """A route's refusal in its own words, with any field messages (I14)."""
    body = reply.body if isinstance(reply.body, dict) else {}
    detail = str(body.get("detail") or "That didn't work.")
    fields = body.get("fields")
    if isinstance(fields, dict) and fields:
        detail += " " + " ".join(f"{name}: {message}" for name, message in fields.items())
    return detail


# --- A change's card ---


async def card(request: Request, tool: Tool, arguments: dict[str, Any]) -> Card:
    """What a confirm tool will change, with each field's value now and after (I15)."""
    path, _, body = split(tool, arguments)
    current: dict[str, Any] = {}
    if tool.method == "PATCH":
        reply = await call(request, "GET", path)
        current = reply.body if reply.ok and isinstance(reply.body, dict) else {}
    fields = [
        Field(
            name=_field_name(name),
            now=await _shown(request, name, current.get(name)) if tool.method == "PATCH" else None,
            after=await _shown(request, name, value) or "None",
        )
        for name, value in body.items()
    ]
    return Card(summary=_summary(tool, current, body), fields=fields)


def _summary(tool: Tool, current: dict[str, Any], body: dict[str, Any]) -> str:
    if tool.name == "move_deal_stage":
        name = current.get("name") or "the deal"
        return f"Move {name} from {_stage(current.get('stage'))} to {_stage(body.get('stage'))}"
    if tool.name == "mark_follow_up_done":
        return f"Mark the follow-up done on {_activity(current)}"
    if tool.method == "POST":
        noun = NOUNS.get(tool.path, "record")
        named = body.get("name") or (body.get("description") and f'"{body["description"]}"')
        return f"Add {noun} {named}" if named else f"Add {noun}"
    noun = NOUNS.get(tool.path.rsplit("/", 1)[0], "record")
    named = current.get("name") or (noun == "activity" and _activity(current)) or ""
    return f"Edit {noun} {named}".rstrip()


def _activity(current: dict[str, Any]) -> str:
    description = str(current.get("description") or "the activity")
    return f'"{description[:60]}"'


def _stage(value: Any) -> str:
    return str(value).capitalize() if value else "None"


def _field_name(name: str) -> str:
    return name.removesuffix("_id").replace("_", " ").capitalize()


async def _shown(request: Request, name: str, value: Any) -> str | None:
    """A value as the card shows it: an id as its record's name, a stage capitalized, a tick as Yes or No."""
    if value is None:
        return None
    if isinstance(value, bool):
        return "Yes" if value else "No"
    if name == "stage":
        return _stage(value)
    if name in LOOKUPS and isinstance(value, int):
        reply = await call(request, "GET", LOOKUPS[name].format(value))
        if reply.ok and isinstance(reply.body, dict) and reply.body.get("name"):
            return str(reply.body["name"])
    return str(value)
