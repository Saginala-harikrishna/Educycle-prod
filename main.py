import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from routers.auth import router as auth_router
from routers.colleges import router as colleges_router
from routers.admin import router as admin_router
from routers.listings import router as listings_router
from routers.pages import router as pages_router
from routers.categories import router as categories_router
from routers.carts import router as carts_router
from routers.support_tickets import router as support_tickets_router
app = FastAPI(title="EduCycle API")

# Allow the Vercel frontend (and local dev) to call this API with cookies.
# The ALLOWED_ORIGINS env var should be a comma-separated list of origins.
_raw_origins = os.getenv(
    "ALLOWED_ORIGINS",
    "https://educycle.tech,https://www.educycle.tech,https://frontend-ecru-eight-64.vercel.app,http://localhost:5173",
)
allow_origins = [o.strip() for o in _raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,      # required so cookies are forwarded
    allow_methods=["*"],
    allow_headers=["*"],
)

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