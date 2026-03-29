import time
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_db

router = APIRouter(prefix="/api/notes", tags=["notes"])


class NoteCreate(BaseModel):
    title: str
    content: str = ""
    folder: str = ""
    tags: str = ""


class NoteUpdate(BaseModel):
    title: str | None = None
    content: str | None = None
    folder: str | None = None
    tags: str | None = None


@router.get("")
async def list_notes(folder: str = "", tag: str = "", page: int = 1, limit: int = 50):
    db = await get_db()
    offset = (page - 1) * limit
    if tag:
        rows = await db.execute_fetchall(
            "SELECT * FROM notes WHERE tags LIKE ? ORDER BY updated_at DESC LIMIT ? OFFSET ?",
            (f"%{tag}%", limit, offset)
        )
    elif folder:
        rows = await db.execute_fetchall(
            "SELECT * FROM notes WHERE folder = ? ORDER BY updated_at DESC LIMIT ? OFFSET ?",
            (folder, limit, offset)
        )
    else:
        rows = await db.execute_fetchall(
            "SELECT * FROM notes ORDER BY updated_at DESC LIMIT ? OFFSET ?",
            (limit, offset)
        )
    return {"notes": [dict(r) for r in rows]}


@router.get("/search")
async def search_notes(q: str):
    db = await get_db()
    rows = await db.execute_fetchall(
        "SELECT n.* FROM notes n JOIN notes_fts f ON n.id = f.rowid WHERE notes_fts MATCH ? ORDER BY n.updated_at DESC LIMIT 30",
        (q,)
    )
    return {"notes": [dict(r) for r in rows]}


@router.get("/tags")
async def list_tags():
    db = await get_db()
    rows = await db.execute_fetchall("SELECT tags FROM notes WHERE tags != ''")
    counts = {}
    for r in rows:
        for t in dict(r)["tags"].split(","):
            t = t.strip()
            if t:
                counts[t] = counts.get(t, 0) + 1
    return [{"name": k, "count": v} for k, v in sorted(counts.items(), key=lambda x: -x[1])]


@router.get("/{note_id}")
async def get_note(note_id: int):
    db = await get_db()
    rows = await db.execute_fetchall("SELECT * FROM notes WHERE id = ?", (note_id,))
    if not rows:
        raise HTTPException(404)
    return dict(rows[0])


@router.post("")
async def create_note(n: NoteCreate):
    db = await get_db()
    now = time.time()
    cur = await db.execute(
        "INSERT INTO notes (title, content, folder, tags, created_at, updated_at) VALUES (?,?,?,?,?,?)",
        (n.title, n.content, n.folder, n.tags, now, now)
    )
    await db.commit()
    rows = await db.execute_fetchall("SELECT * FROM notes WHERE id = ?", (cur.lastrowid,))
    return dict(rows[0])


@router.put("/{note_id}")
async def update_note(note_id: int, n: NoteUpdate):
    db = await get_db()
    existing = await db.execute_fetchall("SELECT * FROM notes WHERE id = ?", (note_id,))
    if not existing:
        raise HTTPException(404)

    updates = {}
    if n.title is not None: updates["title"] = n.title
    if n.content is not None: updates["content"] = n.content
    if n.folder is not None: updates["folder"] = n.folder
    if n.tags is not None: updates["tags"] = n.tags
    updates["updated_at"] = time.time()

    set_clause = ", ".join(f"{k} = ?" for k in updates)
    await db.execute(f"UPDATE notes SET {set_clause} WHERE id = ?", (*updates.values(), note_id))
    await db.commit()
    rows = await db.execute_fetchall("SELECT * FROM notes WHERE id = ?", (note_id,))
    return dict(rows[0])


@router.delete("/{note_id}")
async def delete_note(note_id: int):
    db = await get_db()
    await db.execute("DELETE FROM notes WHERE id = ?", (note_id,))
    await db.commit()
    return {"status": "deleted"}
