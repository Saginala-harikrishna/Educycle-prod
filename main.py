from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from routers.auth import router as auth_router
from routers.colleges import router as colleges_router
from routers.admin import router as admin_router
from routers.listings import router as listings_router
from routers.pages import router as pages_router
from routers.categories import router as categories_router
from routers.carts import router as carts_router
app = FastAPI(title="EduCycle API")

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