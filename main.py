from fastapi import FastAPI
from routers.auth import router as auth_router
from routers.colleges import router as colleges_router
from routers.admin import router as admin_router
app = FastAPI(title="EduCycle API")
app.include_router(auth_router)
app.include_router(colleges_router)
app.include_router(admin_router)