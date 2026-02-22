"""
CivicSense API - Main Application Entry Point
"""
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

from app.core.config import settings
from app.api import auth, locations, posts, feed, ai


@asynccontextmanager
async def lifespan(app: FastAPI):
    print(f"🚀 Starting {settings.APP_NAME} v{settings.APP_VERSION}")
    # Ensure uploads directory exists
    os.makedirs(settings.MEDIA_UPLOAD_DIR, exist_ok=True)
    yield
    print(f"🛑 Shutting down {settings.APP_NAME}")


app = FastAPI(
    title=settings.APP_NAME,
    description="CivicSense — Location-first civic engagement platform",
    version=settings.APP_VERSION,
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API Routers
app.include_router(auth.router,      prefix="/api/v1")
app.include_router(locations.router, prefix="/api/v1")
app.include_router(posts.router,     prefix="/api/v1")
app.include_router(feed.router,      prefix="/api/v1")
app.include_router(ai.router,        prefix="/api/v1")

# Serve uploaded media files
app.mount("/media", StaticFiles(directory=settings.MEDIA_UPLOAD_DIR), name="media")


@app.get("/")
async def root():
    return {
        "name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "status": "running",
        "docs": "/api/docs",
    }


@app.get("/health")
async def health():
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=settings.DEBUG)
