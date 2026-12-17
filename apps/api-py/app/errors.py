"""Error responses in the shape the website reads: {"statusCode", "message", "error"}."""

from http import HTTPStatus

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from starlette.exceptions import HTTPException as StarletteHTTPException


def _body(status: int, message: str | list[str] | None = None) -> dict:
    phrase = HTTPStatus(status).phrase
    if message is None or message == phrase:
        return {"statusCode": status, "message": phrase}
    return {"statusCode": status, "message": message, "error": phrase}


def _field_message(err: dict) -> str:
    loc = [str(p) for p in err.get("loc", ()) if p not in ("body", "query", "path")]
    field = ".".join(loc) or "request"
    msg = err.get("msg", "is invalid")
    msg = msg.removeprefix("Value error, ")
    return f"{field}: {msg}"


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(StarletteHTTPException)
    async def http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        return JSONResponse(_body(exc.status_code, exc.detail), status_code=exc.status_code, headers=exc.headers)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse(_body(400, [_field_message(e) for e in exc.errors()]), status_code=400)

    @app.exception_handler(RateLimitExceeded)
    async def too_many(_: Request, __: RateLimitExceeded) -> JSONResponse:
        return JSONResponse(_body(429, "Too many requests. Please wait a minute and try again."), status_code=429)
