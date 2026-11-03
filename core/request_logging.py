import logging
import re
import time
from uuid import UUID, uuid4

from starlette.types import ASGIApp, Message, Receive, Scope, Send

from core.logging_config import error_category, request_id_context

logger = logging.getLogger(__name__)
REQUEST_ID_HEADER = b"x-request-id"
_UUID_V4_PATTERN = re.compile(
    r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-4[0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$"
)


def validated_request_id(value: str | None) -> str:
    if value and _UUID_V4_PATTERN.fullmatch(value):
        try:
            parsed = UUID(value)
        except ValueError:
            pass
        else:
            if parsed.version == 4:
                return str(parsed)
    return str(uuid4())


class RequestLoggingMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        supplied_id = next(
            (
                value.decode("latin-1")
                for name, value in scope.get("headers", ())
                if name.lower() == REQUEST_ID_HEADER
            ),
            None,
        )
        request_id = validated_request_id(supplied_id)
        scope.setdefault("state", {})["request_id"] = request_id
        token = request_id_context.set(request_id)
        started = time.perf_counter()
        status_code = 500
        exception_category: str | None = None
        response_started = False
        logged = False

        def route_template() -> str:
            route = scope.get("route")
            path = getattr(route, "path", None)
            return path if isinstance(path, str) else "<unmatched>"

        def write_request_log() -> None:
            nonlocal logged
            if logged:
                return
            logged = True
            if exception_category is not None:
                classification = exception_category
            elif status_code == 422:
                classification = "validation_error"
            elif 400 <= status_code < 500:
                classification = "http_error"
            elif status_code >= 500:
                classification = "server_error"
            else:
                classification = None
            logger.log(
                logging.ERROR if status_code >= 500 else logging.INFO,
                "http_request",
                extra={
                    "event": "http_request",
                    "request_id": request_id,
                    "method": scope.get("method", ""),
                    "route": route_template(),
                    "status_code": status_code,
                    "status_class": f"{status_code // 100}xx",
                    "duration_ms": round((time.perf_counter() - started) * 1000, 3),
                    "exception_category": classification,
                },
            )

        async def send_with_request_id(message: Message) -> None:
            nonlocal status_code, response_started
            if message["type"] == "http.response.start":
                response_started = True
                status_code = int(message["status"])
                headers = list(message.get("headers", []))
                if not any(name.lower() == REQUEST_ID_HEADER for name, _ in headers):
                    headers.append((REQUEST_ID_HEADER, request_id.encode("ascii")))
                message = {**message, "headers": headers}
            await send(message)
            if message["type"] == "http.response.body" and not message.get("more_body", False):
                write_request_log()

        try:
            await self.app(scope, receive, send_with_request_id)
        except Exception as exception:
            exception_category = error_category(exception)
            if exception_category == "database_pool_timeout":
                from db.observability import log_pool_checkout_timeout

                log_pool_checkout_timeout()
            if response_started:
                write_request_log()
                raise
            status_code = 500
            body = b"Internal Server Error"
            await send_with_request_id(
                {
                    "type": "http.response.start",
                    "status": status_code,
                    "headers": [
                        (b"content-type", b"text/plain; charset=utf-8"),
                        (b"content-length", str(len(body)).encode("ascii")),
                    ],
                }
            )
            await send_with_request_id({"type": "http.response.body", "body": body})
        finally:
            if not logged:
                write_request_log()
            request_id_context.reset(token)