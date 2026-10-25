import tempfile

from starlette.types import ASGIApp, Message, Receive, Scope, Send

MAX_LISTING_REQUEST_BODY_SIZE = 16 * 1024 * 1024


class ListingBodySizeLimitMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(
        self,
        scope: Scope,
        receive: Receive,
        send: Send,
    ) -> None:
        if (
            scope["type"] != "http"
            or scope.get("method") != "POST"
            or scope.get("path") not in {"/listings", "/listings/"}
        ):
            await self.app(scope, receive, send)
            return

        content_lengths = [
            value
            for name, value in scope.get("headers", [])
            if name.lower() == b"content-length"
        ]
        if len(content_lengths) > 1:
            await self._reject(send, 400, "Invalid Content-Length header.")
            return

        if content_lengths:
            try:
                content_length = int(content_lengths[0])
            except ValueError:
                await self._reject(send, 400, "Invalid Content-Length header.")
                return
            if content_length < 0:
                await self._reject(send, 400, "Invalid Content-Length header.")
                return
            if content_length > MAX_LISTING_REQUEST_BODY_SIZE:
                await self._reject(
                    send,
                    413,
                    "Listing request body exceeds the 16 MiB limit.",
                )
                return

        body_file = tempfile.SpooledTemporaryFile(max_size=1024 * 1024)  # noqa: SIM115
        body_size = 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                body_file.close()
                return
            chunk = message.get("body", b"")
            body_size += len(chunk)
            if body_size > MAX_LISTING_REQUEST_BODY_SIZE:
                body_file.close()
                await self._reject(
                    send,
                    413,
                    "Listing request body exceeds the 16 MiB limit.",
                )
                return
            body_file.write(chunk)
            if not message.get("more_body", False):
                break

        body_file.seek(0)
        body_complete = False

        async def replay_receive() -> Message:
            nonlocal body_complete
            if body_complete:
                return await receive()
            chunk = body_file.read(64 * 1024)
            more_body = body_file.tell() < body_size
            if not more_body:
                body_complete = True
                body_file.close()
            return {
                "type": "http.request",
                "body": chunk,
                "more_body": more_body,
            }

        try:
            await self.app(scope, replay_receive, send)
        finally:
            body_file.close()

    @staticmethod
    async def _reject(send: Send, status_code: int, detail: str) -> None:
        body = ('{"detail":"' + detail + '"}').encode("utf-8")
        await send(
            {
                "type": "http.response.start",
                "status": status_code,
                "headers": [
                    (b"content-type", b"application/json"),
                    (b"content-length", str(len(body)).encode("ascii")),
                ],
            }
        )
        await send(
            {
                "type": "http.response.body",
                "body": body,
                "more_body": False,
            }
        )