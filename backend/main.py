"""Starts the API, and creates the database on first start."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

from backend.crm import activities, contacts, dashboard, deals, organizations, sample_data


@asynccontextmanager
async def lifespan(_app):
    sample_data.create_database_if_new()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)
for area in (organizations, contacts, deals, activities, dashboard):
    app.include_router(area.router)


def refuse(status: int, message: str) -> JSONResponse:
    return JSONResponse({"detail": message}, status)


@app.middleware("http")
async def only_this_app(request: Request, call_next):
    """There's no sign-in, so requests from any other website are refused."""
    if request.url.hostname not in ("localhost", "127.0.0.1"):
        return refuse(403, "Accountable can only be used from this computer.")
    origin = request.headers.get("origin")
    if origin and origin != f"http://{request.headers['host']}":
        return refuse(403, "Requests from other websites are refused.")
    is_json = request.headers.get("content-type", "").startswith("application/json")
    if request.method in ("POST", "PATCH") and not is_json:
        return refuse(415, "Requests must be JSON.")
    return await call_next(request)


@app.exception_handler(RequestValidationError)
async def explain_invalid(_request, invalid: RequestValidationError):
    """Says what's wrong in words that can be shown in a form."""
    error = invalid.errors()[0]
    if error["type"] == "value_error":
        return refuse(422, str(error["ctx"]["error"]))
    field = str(error["loc"][-1]).removesuffix("_cents").removesuffix("_id").replace("_", " ").capitalize()
    if error["type"] in ("missing", "string_too_short") or error["input"] is None:
        return refuse(422, f"{field} is required.")
    return refuse(422, f"{field} isn't valid: {error['msg'].lower()}.")


@app.exception_handler(IntegrityError)
async def explain_broken_link(_request, _error):
    return refuse(422, "A record this links to no longer exists. Choose another one.")
