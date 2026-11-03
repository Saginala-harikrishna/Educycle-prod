from starlette.types import ASGIApp, Message, Receive, Scope, Send

MAX_LISTING_REQUEST_BODY_SIZE = 16 * 1024 * 1024


class _ListingBodyTooLarge(Exception):
    pass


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

        body_size = 0

        async def limited_receive() -> Message:
            nonlocal body_size
            message = await receive()
            if message["type"] == "http.request":
                body_size += len(message.get("body", b""))
                if body_size > MAX_LISTING_REQUEST_BODY_SIZE:
                    raise _ListingBodyTooLarge
            return message

        try:
            await self.app(scope, limited_receive, send)
        except _ListingBodyTooLarge:
            await self._reject(
                send,
                413,
                "Listing request body exceeds the 16 MiB limit.",
            )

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