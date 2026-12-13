"""The conversation as the sidebar sends it, and the Copilot's reply (I4, I7, I15).

The conversation lives in the browser tab and comes whole with each request. The backend
trusts none of the kinds, labels or chips in it: it looks every tool up again in tools.py.
"""

from typing import Annotated, Any, Literal

from pydantic import BaseModel, Field, StrictBool, field_validator

from accountable import api

MAX_QUESTION = 2_000
QUESTION_MESSAGE = "Ask a question of 1 to 2,000 characters."
FIELD_MESSAGES = {"content": QUESTION_MESSAGE}

Chip = Literal["done", "cancelled", "blocked", "failed"]
"""How a tool call ended. A call with no reply yet is waiting for the person (I13)."""


class ToolCall(api.Request):
    id: Annotated[str, Field(min_length=1, max_length=200)]
    name: Annotated[str, Field(min_length=1, max_length=200)]
    arguments: dict[str, Any] = Field(default_factory=dict)
    label: str | None = None
    """The tool's plain name, which the backend fills in for the sidebar."""
    kind: str | None = None
    """read, confirm or blocked, filled in by the backend for the sidebar, and never read back."""
    link: str | None = None
    """The page of the one record the call names, such as /deals/12, when it names one."""


class Question(api.Request):
    role: Literal["user"]
    content: str

    @field_validator("content")
    @classmethod
    def _question(cls, value: str) -> str:
        value = value.strip()
        if not 1 <= len(value) <= MAX_QUESTION:
            raise ValueError(QUESTION_MESSAGE)
        return value


class Answer(api.Request):
    role: Literal["assistant"]
    content: str = ""
    tool_calls: list[ToolCall] = Field(default_factory=list)


class ToolReply(api.Request):
    role: Literal["tool"]
    tool_call_id: str
    chip: Chip
    content: str


Message = Annotated[Question | Answer | ToolReply, Field(discriminator="role")]


class Decision(api.Request):
    tool_call_id: str
    confirmed: StrictBool


class Chat(api.Request):
    messages: Annotated[list[Message], Field(min_length=1)]
    decision: Decision | None = None


class CardField(BaseModel):
    name: str
    now: str | None
    after: str


class Pending(BaseModel):
    """The change waiting for the person to confirm or cancel (I15)."""

    tool_call_id: str
    label: str
    summary: str
    fields: list[CardField]


class ChatReply(BaseModel):
    messages: list[Message]
    """Only the messages this request added."""
    pending: Pending | None
    changed: bool
    """Whether a confirmed change ran, so the sidebar reads everything again (I18)."""


class Status(BaseModel):
    available: bool
    model: str | None
