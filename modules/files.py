import os
import time
import secrets
import mimetypes
from pathlib import Path
from datetime import datetime, timedelta

from fastapi import APIRouter, UploadFile, File, HTTPException, Query, Body
from fastapi.responses import FileResponse, StreamingResponse, RedirectResponse
from database import get_db
from config import UPLOADS_DIR

router = APIRouter(prefix="/api/files", tags=["files"])

SHARE_TOKENS = {}


@router.get("")
async def list_files(folder: str = "/", page: int = 1, limit: int = 100):
    db = await get_db()
    offset = (page - 1) * limit
    rows = await db.execute_fetchall(
        "SELECT * FROM files WHERE folder = ? ORDER BY is_folder DESC, name ASC LIMIT ? OFFSET ?",
        (folder, limit, offset)
    )
    total = (await db.execute_fetchall(
        "SELECT COUNT(*) FROM files WHERE folder = ?", (folder,)
    ))[0][0]
    return {"files": [dict(r) for r in rows], "total": total, "folder": folder}


@router.get("/all")
async def list_all(page: int = 1, limit: int = 200):
    db = await get_db()
    offset = (page - 1) * limit
    rows = await db.execute_fetchall(
        "SELECT * FROM files WHERE is_folder = 0 ORDER BY created_at DESC LIMIT ? OFFSET ?",
        (limit, offset)
    )
    return {"files": [dict(r) for r in rows]}


@router.get("/search")
async def search_files(q: str):
    db = await get_db()
    rows = await db.execute_fetchall(
        "SELECT * FROM files WHERE name LIKE ? ORDER BY created_at DESC LIMIT 50",
        (f"%{q}%",)
    )
    return {"files": [dict(r) for r in rows]}


@router.get("/shares")
async def list_shares():
    db = await get_db()
    rows = await db.execute_fetchall(
        "SELECT s.*, f.name, f.size, f.mime FROM shares s JOIN files f ON s.file_id = f.id ORDER BY s.created_at DESC"
    )
    return {"shares": [dict(r) for r in rows]}


@router.post("/share")
async def create_share(data: dict = Body(...)):
    file_id = data.get("file_id")
    expires_hours = data.get("expires_hours", 24)
    password = data.get("password", "")
    db = await get_db()
    rows = await db.execute_fetchall("SELECT * FROM files WHERE id = ? AND is_folder = 0", (file_id,))
    if not rows:
        raise HTTPException(404, "File not found")
    
    token = secrets.token_urlsafe(16)
    now = time.time()
    expires_at = now + (expires_hours * 3600)
    
    await db.execute(
        "INSERT INTO shares (file_id, token, password, expires_at, created_at) VALUES (?,?,?,?,?)",
        (file_id, token, password, expires_at, now)
    )
    await db.commit()
    
    return {"token": token, "expires_at": expires_at, "url": f"/file/{token}"}


@router.post("/upload")
async def upload_file(file: UploadFile = File(...), folder: str = "/"):
    db = await get_db()
    now = time.time()

    # Create folder path
    safe_folder = folder.strip("/")
    folder_path = UPLOADS_DIR / safe_folder if safe_folder else UPLOADS_DIR
    folder_path.mkdir(parents=True, exist_ok=True)

    # Save file
    safe_name = file.filename.replace("..", "_").replace("/", "_")
    file_path = folder_path / safe_name

    # Handle duplicates
    counter = 1
    stem = file_path.stem
    suffix = file_path.suffix
    while file_path.exists():
        file_path = folder_path / f"{stem}_{counter}{suffix}"
        counter += 1

    content = await file.read()
    file_path.write_bytes(content)

    mime = file.content_type or mimetypes.guess_type(str(file_path))[0] or ""
    rel_path = str(file_path.relative_to(UPLOADS_DIR))

    await db.execute(
        "INSERT INTO files (name, path, size, mime, folder, created_at) VALUES (?,?,?,?,?,?)",
        (file_path.name, rel_path, len(content), mime, folder, now)
    )
    await db.commit()

    row = await db.execute_fetchall("SELECT * FROM files WHERE path = ?", (rel_path,))
    return dict(row[0])


@router.post("/mkdir")
async def create_folder(name: str, parent: str = "/"):
    db = await get_db()
    now = time.time()
    folder = f"{parent.rstrip('/')}/{name}".lstrip("/")
    (UPLOADS_DIR / folder).mkdir(parents=True, exist_ok=True)

    await db.execute(
        "INSERT OR IGNORE INTO files (name, path, size, folder, created_at, is_folder) VALUES (?,?,?,?,?,1)",
        (name, folder, 0, parent, now)
    )
    await db.commit()
    return {"status": "ok", "folder": folder}


@router.get("/download/{file_id}")
async def download_file(file_id: int):
    db = await get_db()
    rows = await db.execute_fetchall("SELECT * FROM files WHERE id = ? AND is_folder = 0", (file_id,))
    if not rows:
        raise HTTPException(404)
    f = dict(rows[0])
    full_path = UPLOADS_DIR / f["path"]
    if not full_path.exists():
        raise HTTPException(404, "File not found on disk")
    return FileResponse(str(full_path), filename=f["name"], media_type=f["mime"])


@router.delete("/{file_id}")
async def delete_file(file_id: int):
    db = await get_db()
    rows = await db.execute_fetchall("SELECT * FROM files WHERE id = ?", (file_id,))
    if not rows:
        raise HTTPException(404)
    f = dict(rows[0])
    full_path = UPLOADS_DIR / f["path"]
    if full_path.exists():
        if f.get("is_folder"):
            import shutil
            shutil.rmtree(full_path)
        else:
            full_path.unlink()
    await db.execute("DELETE FROM files WHERE id = ?", (file_id,))
    await db.commit()
    return {"status": "deleted"}


@router.get("/{file_id}")
async def get_file(file_id: int):
    db = await get_db()
    rows = await db.execute_fetchall("SELECT * FROM files WHERE id = ?", (file_id,))
    if not rows:
        raise HTTPException(404)
    return dict(rows[0])
