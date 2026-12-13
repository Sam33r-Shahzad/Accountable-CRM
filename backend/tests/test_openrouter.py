"""Talking to OpenRouter: the request it's sent, the retries and each failure's words (I20)."""

import asyncio
from typing import Any

import httpx
import pytest
from accountable import settings
from accountable.copilot import openrouter

COPILOT = settings.Copilot(key="stand-in-key", model="openrouter/free")
TOOLS = [{"type": "function", "function": {"name": "read_deal", "parameters": {"type": "object"}}}]
ASKED = [{"role": "user", "content": "Which deals close this month?"}]


def complete(copilot: settings.Copilot = COPILOT, **options: Any) -> dict[str, Any]:
    return asyncio.run(openrouter.complete(copilot, ASKED, TOOLS, **options))


def refused(**options: Any) -> openrouter.Failure:
    with pytest.raises(openrouter.Failure) as stopped:
        complete(**options)
    return stopped.value


def status(code: int, **values: Any) -> httpx.Response:
    return httpx.Response(code, **values)


def test_the_request_carries_the_model_the_key_the_conversation_and_every_tool(stand_in_openrouter):
    stand_in_openrouter.says("Two deals close this month.")
    assert complete()["content"] == "Two deals close this month."
    [sent] = stand_in_openrouter.requests
    assert sent == {"model": "openrouter/free", "messages": ASKED, "tools": TOOLS, "tool_choice": "auto"}
    assert stand_in_openrouter.headers[0]["authorization"] == "Bearer stand-in-key"


def test_the_request_goes_to_the_model_and_address_the_settings_name(stand_in_openrouter):
    seen: list[str] = []

    def handle(request: httpx.Request) -> httpx.Response:
        seen.append(str(request.url))
        return stand_in_openrouter.handle(request)

    stand_in_openrouter.says("Hello.")
    copilot = settings.Copilot(key="k", model="anthropic/claude-sonnet", url="http://127.0.0.1:9/v1")
    openrouter.transport = httpx.MockTransport(handle)
    complete(copilot)
    assert seen == ["http://127.0.0.1:9/v1/chat/completions"]
    assert stand_in_openrouter.requests[0]["model"] == "anthropic/claude-sonnet"


def test_tool_choice_can_be_turned_off(stand_in_openrouter):
    stand_in_openrouter.says("Here's what I found.")
    complete(tool_choice="none")
    assert stand_in_openrouter.requests[0]["tool_choice"] == "none"


@pytest.mark.parametrize(
    "failure",
    [
        status(429),
        status(503),
        status(500),
        status(408),
        httpx.ReadTimeout("slow"),
        httpx.ConnectError("no route"),
    ],
    ids=["429", "503", "500", "408", "timeout", "no connection"],
)
def test_a_busy_or_unreachable_model_is_tried_three_more_times_then_says_so(stand_in_openrouter, failure):
    stand_in_openrouter.says(failure, failure, failure, failure)
    stopped = refused()
    assert (stopped.status_code, stopped.detail) == (
        503,
        "The Copilot's model is busy right now. Try again in a minute.",
    )
    assert len(stand_in_openrouter.requests) == 4
    assert stand_in_openrouter.waits == [1, 2, 4]


def test_a_success_on_the_third_try_answers_as_normal(stand_in_openrouter):
    stand_in_openrouter.says(status(429), status(502), "Here you are.")
    assert complete()["content"] == "Here you are."
    assert stand_in_openrouter.waits == [1, 2]


@pytest.mark.parametrize(("asked", "waited"), [("3", 3), ("0.5", 0.5), ("60", 10), ("soon", 1)])
def test_retry_after_is_waited_for_up_to_10_seconds(stand_in_openrouter, asked, waited):
    stand_in_openrouter.says(status(429, headers={"Retry-After": asked}), "Done.")
    complete()
    assert stand_in_openrouter.waits == [waited]


@pytest.mark.parametrize("code", [401, 403])
def test_a_refused_key_says_so_and_isnt_tried_again(stand_in_openrouter, code):
    stand_in_openrouter.says(status(code, json={"error": {"message": "Invalid key stand-in-key"}}))
    stopped = refused()
    assert (stopped.status_code, stopped.detail) == (503, "The Copilot's OpenRouter key was refused.")
    assert len(stand_in_openrouter.requests) == 1


def test_a_conversation_too_long_for_the_model_says_to_start_a_new_one(stand_in_openrouter):
    error = {"error": {"code": 400, "message": "This endpoint's maximum context length is 32768 tokens."}}
    stand_in_openrouter.says(status(400, json=error))
    stopped = refused()
    assert (stopped.status_code, stopped.detail) == (422, "This conversation is too long. Start a new one.")


@pytest.mark.parametrize(
    "reply",
    [
        status(400, json={"error": {"message": "Bad request"}}),
        status(402, json={"error": {"message": "Insufficient credits"}}),
        status(200, json={"choices": []}),
        status(200, text="not json"),
    ],
    ids=["other 400", "402", "no choices", "not JSON"],
)
def test_any_other_failure_says_the_copilot_couldnt_answer(stand_in_openrouter, reply):
    stand_in_openrouter.says(reply)
    stopped = refused()
    assert (stopped.status_code, stopped.detail) == (503, "The Copilot couldn't answer that.")
    assert len(stand_in_openrouter.requests) == 1


def test_an_error_inside_a_200_is_read_by_its_code(stand_in_openrouter):
    busy = status(200, json={"error": {"code": 429, "message": "Rate limited"}})
    stand_in_openrouter.says(busy, "Back now.")
    assert complete()["content"] == "Back now."


def test_the_key_is_in_no_failure(stand_in_openrouter):
    for reply in [status(401, text="stand-in-key is wrong"), status(400, text="stand-in-key")]:
        stand_in_openrouter.says(reply)
        assert "stand-in-key" not in str(refused().detail)
