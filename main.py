import os
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from core.request_limits import ListingBodySizeLimitMiddleware
from routers.auth import router as auth_router
from routers.colleges import router as colleges_router
from routers.admin import router as admin_router
from routers.listings import router as listings_router
from routers.pages import router as pages_router
from routers.categories import router as categories_router
from routers.carts import router as carts_router
from routers.support_tickets import router as support_tickets_router
docs_enabled = os.getenv("ENABLE_API_DOCS", "false").strip().lower() == "true"
app = FastAPI(
    title="EduCycle API",
    docs_url="/docs" if docs_enabled else None,
    redoc_url=None,
    openapi_url="/openapi.json" if docs_enabled else None,
)
app.add_middleware(ListingBodySizeLimitMiddleware)

# Allow the Vercel frontend (and local dev) to call this API with cookies.
# The ALLOWED_ORIGINS env var should be a comma-separated list of origins.
_raw_origins = os.getenv(
    "ALLOWED_ORIGINS",
    "https://educycle.tech,https://www.educycle.tech,http://localhost:5173,http://localhost:8000",
)
allow_origins = [o.strip() for o in _raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,      # required so cookies are forwarded
    allow_methods=["GET", "HEAD", "POST", "PATCH", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def apply_security_headers(request: Request, call_next):
    response = None
    if request.method not in {"GET", "HEAD", "OPTIONS"}:
        origin = request.headers.get("origin")
        has_auth_cookie = bool(
            request.cookies.get("educycle_access_token")
        )
        if (origin is not None and origin not in allow_origins) or (
            origin is None and has_auth_cookie
        ):
            response = JSONResponse(
                status_code=403,
                content={"detail": "Untrusted request origin"},
            )

    if response is None:
        response = await call_next(request)

    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    return response

BASE_DIR = Path(__file__).resolve().parent
app.mount(
	"/static",
	StaticFiles(directory=str(BASE_DIR / "static")),
	name="static",
)

app.include_router(auth_router)
app.include_router(colleges_router)
app.include_router(admin_router)
app.include_router(listings_router)
app.include_router(pages_router)
app.include_router(categories_router)
app.include_router(carts_router)
app.include_router(support_tickets_router)