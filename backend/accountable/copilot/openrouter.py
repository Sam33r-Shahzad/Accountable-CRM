"""The one place that talks to OpenRouter: the request, the retries and each failure in plain words (I20).

The key goes only into the Authorization header of the request to OpenRouter. It's never
logged, put in an error or sent back to the browser.
"""

import asyncio
import json
from collections.abc import Awaitable, Callable
from typing import Any

import httpx
from fastapi import HTTPException

from accountable.settings import Copilot

WAIT_SECONDS = 60
RETRY_WAITS = (1, 2, 4)
LONGEST_WAIT = 10

NOT_SET_UP = "The Copilot isn't set up on this copy of Accountable."
BUSY = "The Copilot's model is busy right now. Try again in a minute."
KEY_REFUSED = "The Copilot's OpenRouter key was refused."
TOO_LONG = "This conversation is too long. Start a new one."
FAILED = "The Copilot couldn't answer that."

TOO_LONG_HINTS = ("context length", "context_length", "maximum context", "too long", "too many tokens")

transport: httpx.AsyncBaseTransport | None = None
"""None for the real network. The tests put a stand-in for OpenRouter here."""

sleep: Callable[[float], Awaitable[None]] = asyncio.sleep
"""The wait between tries, which the tests replace so nothing waits."""


class Failure(HTTPException):
    """A failure the sidebar shows in I20's words, with no detail from OpenRouter in it."""


def _busy() -> Failure:
    return Failure(503, BUSY)


async def complete(
    copilot: Copilot, messages: list[dict[str, Any]], tools: list[dict[str, Any]], *, tool_choice: str = "auto"
) -> dict[str, Any]:
    """The model's next message: its text, its tool calls, or both."""
    request = {"model": copilot.model, "messages": messages, "tools": tools, "tool_choice": tool_choice}
    headers = {"Authorization": f"Bearer {copilot.key}"}
    tries = len(RETRY_WAITS) + 1
    for attempt in range(tries):
        try:
            async with httpx.AsyncClient(transport=transport, timeout=WAIT_SECONDS) as client:
                reply = await client.post(f"{copilot.url}/chat/completions", json=request, headers=headers)
        except httpx.TransportError:
            failure, wait = _busy(), None
        else:
            failure, wait = _failure(reply)
            if failure is None:
                return _message(reply)
        if not _retried(failure) or attempt == tries - 1:
            raise failure
        await sleep(wait if wait is not None else RETRY_WAITS[attempt])
    raise _busy()  # pragma: no cover - the loop always returns or raises


def _retried(failure: Failure) -> bool:
    return failure.detail == BUSY


def _failure(reply: httpx.Response) -> tuple[Failure | None, float | None]:
    """What went wrong, if anything, and how long OpenRouter asked us to wait before trying again."""
    body = _json(reply)
    error = body.get("error") if isinstance(body, dict) else None
    status = reply.status_code
    if status == 200 and error is None:
        return None, None
    if status == 200 and isinstance(error, dict):
        status = int(error.get("code") or 500) if str(error.get("code", "")).isdigit() else 500
    if status in (401, 403):
        return Failure(503, KEY_REFUSED), None
    if status == 400 and _says_too_long(error, reply.text):
        return Failure(422, TOO_LONG), None
    if status in (408, 429) or status >= 500:
        return _busy(), _retry_after(reply)
    return Failure(503, FAILED), None


def _says_too_long(error: Any, text: str) -> bool:
    words = (json.dumps(error) if error is not None else text).casefold()
    return any(hint in words for hint in TOO_LONG_HINTS)


def _retry_after(reply: httpx.Response) -> float | None:
    value = reply.headers.get("retry-after", "").strip()
    try:
        seconds = float(value)
    except ValueError:
        return None
    return min(max(seconds, 0), LONGEST_WAIT)


def _json(reply: httpx.Response) -> Any:
    try:
        return reply.json()
    except ValueError:
        return None


def _message(reply: httpx.Response) -> dict[str, Any]:
    body = _json(reply)
    try:
        message = body["choices"][0]["message"]
    except (KeyError, IndexError, TypeError):
        raise Failure(503, FAILED) from None
    if not isinstance(message, dict):
        raise Failure(503, FAILED)
    return message
