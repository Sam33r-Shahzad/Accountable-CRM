"""Starts the API, brings the database up to date, and serves the built frontend."""

from contextlib import asynccontextmanager
from pathlib import Path
from urllib.parse import urlsplit

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy.exc import IntegrityError

from backend.auth import current_user
from backend.crm import activities, contacts, dashboard, deals, organizations, sample_data, search

BUILT = Path(__file__).parent.parent / "frontend" / "dist"


@asynccontextmanager
async def lifespan(_app):
    sample_data.prepare_database()
    yield


# No /docs pages: the API is only for this app.
app = FastAPI(title="Accountable", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
# Every route that gives or changes data needs someone signed in. The page itself doesn't, so it can show the sign-in.
for area in (organizations, contacts, deals, activities, dashboard, search):
    app.include_router(area.router, dependencies=[Depends(current_user)])


def refuse(status: int, message: str) -> JSONResponse:
    return JSONResponse({"detail": message}, status)


@app.middleware("http")
async def only_this_app(request: Request, call_next):
    """Requests from other websites are refused, and so is anything a plain HTML form could send."""
    origin = request.headers.get("origin")
    if origin and urlsplit(origin).netloc != request.headers.get("host"):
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


@app.get("/{path:path}", include_in_schema=False)
def page(path: str):
    """The built frontend: its files, and index.html for every other address, so a link to a record opens it."""
    if path == "api" or path.startswith("api/"):
        raise HTTPException(404, "There's nothing at this address.")
    file = (BUILT / path).resolve()
    if path and file.is_file() and file.is_relative_to(BUILT.resolve()):
        return FileResponse(file)
    if not (BUILT / "index.html").is_file():
        raise HTTPException(404, "The frontend hasn't been built. Run npm run build.")
    return FileResponse(BUILT / "index.html", headers={"cache-control": "no-cache"})
