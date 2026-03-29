import json
import time
import secrets
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Depends, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from config import config
from database import init_db, close_db, get_db
from modules import files, notes, bookmarks, tasks

import os
from pathlib import Path

BASE_DIR = Path(__file__).parent
STATIC_DIR = BASE_DIR / "static"

# In-memory sessions
sessions: dict[str, dict] = {}


def create_session(username: str) -> str:
    token = secrets.token_hex(32)
    sessions[token] = {"user": username, "created": time.time()}
    return token


def get_session(request: Request) -> dict | None:
    token = request.cookies.get("nebula_session") or request.headers.get("X-Session-Token")
    if token and token in sessions:
        return sessions[token]
    return None


def require_auth(request: Request):
    if not get_session(request):
        raise HTTPException(401, "Not authenticated")


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield
    await close_db()


app = FastAPI(title="Nebula", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


# --- Auth endpoints ---
@app.post("/api/auth/login")
async def login(request: Request):
    body = await request.json()
    username = body.get("username", "")
    password = body.get("password", "")
    if username == config.admin_user and config.check_pass(password):
        token = create_session(username)
        resp = JSONResponse({"status": "ok", "token": token})
        resp.set_cookie("nebula_session", token, httponly=True, max_age=86400*30, samesite="lax")
        return resp
    raise HTTPException(401, "Invalid credentials")


@app.post("/api/auth/logout")
async def logout(request: Request):
    token = request.cookies.get("nebula_session")
    if token:
        sessions.pop(token, None)
    resp = JSONResponse({"status": "ok"})
    resp.delete_cookie("nebula_session")
    return resp


@app.get("/api/auth/check")
async def check_auth(request: Request):
    s = get_session(request)
    return {"authenticated": s is not None, "user": s["user"] if s else None}


# --- Module routers (protected) ---
app.include_router(files.router, dependencies=[Depends(require_auth)])
app.include_router(notes.router, dependencies=[Depends(require_auth)])
app.include_router(bookmarks.router, dependencies=[Depends(require_auth)])
app.include_router(tasks.router, dependencies=[Depends(require_auth)])


# --- Dashboard ---
@app.get("/api/dashboard/stats", dependencies=[Depends(require_auth)])
async def dashboard_stats():
    db = await get_db()
    files_count = (await db.execute_fetchall("SELECT COUNT(*) FROM files WHERE is_folder = 0"))[0][0]
    notes_count = (await db.execute_fetchall("SELECT COUNT(*) FROM notes"))[0][0]
    bookmarks_count = (await db.execute_fetchall("SELECT COUNT(*) FROM bookmarks"))[0][0]
    tasks_count = (await db.execute_fetchall("SELECT COUNT(*) FROM tasks"))[0][0]
    tasks_todo = (await db.execute_fetchall("SELECT COUNT(*) FROM tasks WHERE column = 'todo'"))[0][0]
    tasks_done = (await db.execute_fetchall("SELECT COUNT(*) FROM tasks WHERE column = 'done'"))[0][0]
    return {
        "files": files_count,
        "notes": notes_count,
        "bookmarks": bookmarks_count,
        "tasks": tasks_count,
        "tasks_todo": tasks_todo,
        "tasks_done": tasks_done,
    }


# --- SPA ---
@app.get("/")
async def index():
    path = STATIC_DIR / "index.html"
    if path.exists():
        return HTMLResponse(path.read_text())
    return HTMLResponse("<h1>Nebula</h1><p>Building...</p>")


app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=9000)
