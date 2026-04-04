import json
import time
import secrets
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Depends, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles

from config import config, UPLOADS_DIR
from database import init_db, close_db, get_db
from modules import files, notes, bookmarks, tasks, speeddial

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
app.include_router(speeddial.router, dependencies=[Depends(require_auth)])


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


@app.get("/file/{token}")
async def share_page(token: str):
    db = await get_db()
    rows = await db.execute_fetchall(
        "SELECT s.*, f.name, f.path, f.mime, f.size FROM shares s JOIN files f ON s.file_id = f.id WHERE s.token = ?",
        (token,)
    )
    if not rows:
        return HTMLResponse("""
        <!DOCTYPE html>
        <html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <title>Файл не найден - Nebula</title>
        <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { background: #0f0f1a; color: #e0e0f0; font-family: -apple-system, Inter, sans-serif; min-height: 100vh; display: flex; align-items: center; justify-content: center; }
            .container { text-align: center; padding: 40px; }
            h1 { font-size: 32px; margin-bottom: 16px; }
            p { color: #8888aa; }
            a { color: #7c5cfc; }
        </style></head>
        <body><div class="container"><h1>❌ Ссылка недействительна</h1><p>Эта ссылка на файл не существует или истекла.</p></div></body></html>
        """, status_code=404)
    
    share = dict(rows[0])
    
    if share["expires_at"] and share["expires_at"] < time.time():
        return HTMLResponse("""
        <!DOCTYPE html>
        <html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <title>Ссылка истекла - Nebula</title>
        <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { background: #0f0f1a; color: #e0e0f0; font-family: -apple-system, Inter, sans-serif; min-height: 100vh; display: flex; align-items: center; justify-content: center; }
            .container { text-align: center; padding: 40px; }
            h1 { font-size: 32px; margin-bottom: 16px; }
            p { color: #8888aa; }
        </style></head>
        <body><div class="container"><h1>⏰ Ссылка истекла</h1><p>Срок действия этой ссылки на файл истёк.</p></div></body></html>
        """, status_code=410)
    
    name = share["name"]
    size = share["size"]
    mime = share["mime"] or ""
    is_image = mime.startswith("image/")
    
    def fmt_size(b):
        if not b: return "0 B"
        u = ["B", "KB", "MB", "GB", "TB"]
        i = 0
        s = b
        while s >= 1024 and i < len(u) - 1:
            s /= 1024
            i += 1
        return f"{s:.1f} {u[i]}"
    
    def get_icon(m):
        if not m: return "📄"
        if m.startswith("image/"): return "🖼️"
        if m.startswith("video/"): return "🎬"
        if m.startswith("audio/"): return "🎵"
        if "pdf" in m: return "📕"
        if "zip" in m or "archive" in m: return "📦"
        if "word" in m or "document" in m: return "📝"
        if "excel" in m or "spreadsheet" in m: return "📊"
        if "text" in m: return "📃"
        return "📄"
    
    icon = get_icon(mime)
    size_str = fmt_size(size)
    expires = share["expires_at"]
    expires_str = "Бессрочно" if not expires else f"до {time.strftime('%d.%m.%Y %H:%M', time.localtime(expires))}"
    
    preview_html = ""
    if is_image:
        preview_html = f'''
        <div class="preview">
            <img src="/file/{token}/download" alt="{name}" />
        </div>
        '''
    
    return HTMLResponse(f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>{name} - Nebula</title>
        <style>
            * {{ margin: 0; padding: 0; box-sizing: border-box; }}
            body {{
                background: #0f0f1a;
                color: #e0e0f0;
                font-family: -apple-system, Inter, sans-serif;
                min-height: 100vh;
            }}
            .container {{
                max-width: 600px;
                margin: 0 auto;
                padding: 60px 20px;
            }}
            .header {{
                display: flex;
                align-items: center;
                gap: 12px;
                margin-bottom: 32px;
            }}
            .logo {{
                font-size: 24px;
                font-weight: 900;
                color: #7c5cfc;
            }}
            .card {{
                background: #1a1a2e;
                border: 1px solid #2a2a4a;
                border-radius: 16px;
                padding: 32px;
                text-align: center;
            }}
            .icon {{
                font-size: 72px;
                margin-bottom: 20px;
            }}
            .filename {{
                font-size: 24px;
                font-weight: 700;
                word-break: break-all;
                margin-bottom: 8px;
            }}
            .meta {{
                color: #8888aa;
                font-size: 14px;
                margin-bottom: 24px;
            }}
            .meta span {{
                margin: 0 8px;
            }}
            .preview {{
                margin-bottom: 24px;
                border-radius: 12px;
                overflow: hidden;
                background: #0f0f1a;
            }}
            .preview img {{
                max-width: 100%;
                max-height: 300px;
                object-fit: contain;
            }}
            .download-btn {{
                display: inline-flex;
                align-items: center;
                gap: 10px;
                background: #7c5cfc;
                color: white;
                border: none;
                padding: 14px 32px;
                border-radius: 12px;
                font-size: 16px;
                font-weight: 700;
                cursor: pointer;
                text-decoration: none;
                transition: all 0.2s;
            }}
            .download-btn:hover {{
                filter: brightness(1.15);
                transform: translateY(-2px);
            }}
            .info {{
                margin-top: 24px;
                padding-top: 24px;
                border-top: 1px solid #2a2a4a;
                display: flex;
                justify-content: center;
                gap: 32px;
                font-size: 13px;
                color: #8888aa;
            }}
            .info-item {{
                display: flex;
                flex-direction: column;
                gap: 4px;
            }}
            .info-label {{
                font-size: 11px;
                text-transform: uppercase;
                letter-spacing: 1px;
            }}
            .expires-soon {{
                color: #fbbf24;
            }}
            .expired {{
                color: #f87171;
            }}
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <div class="logo">☁️ Nebula</div>
            </div>
            <div class="card">
                <div class="icon">{icon}</div>
                <div class="filename">{name}</div>
                <div class="meta">
                    <span>{size_str}</span>
                    <span>•</span>
                    <span>{expires_str}</span>
                </div>
                {preview_html}
                <a href="/file/{token}/download" class="download-btn">
                    <span>⬇</span> Скачать файл
                </a>
                <div class="info">
                    <div class="info-item">
                        <span class="info-label">Размер</span>
                        <span>{size_str}</span>
                    </div>
                    <div class="info-item">
                        <span class="info-label">Тип</span>
                        <span>{mime or 'Неизвестно'}</span>
                    </div>
                </div>
            </div>
        </div>
    </body>
    </html>
    """)


@app.get("/file/{token}/download")
async def download_shared_file(token: str):
    db = await get_db()
    rows = await db.execute_fetchall(
        "SELECT s.*, f.name, f.path, f.mime FROM shares s JOIN files f ON s.file_id = f.id WHERE s.token = ?",
        (token,)
    )
    if not rows:
        raise HTTPException(404, "Share not found")
    
    share = dict(rows[0])
    
    if share["expires_at"] and share["expires_at"] < time.time():
        raise HTTPException(410, "Share expired")
    
    full_path = UPLOADS_DIR / share["path"]
    if not full_path.exists():
        raise HTTPException(404, "File not found")
    
    return FileResponse(str(full_path), filename=share["name"], media_type=share["mime"])


app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=9007)
