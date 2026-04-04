import time
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_db

router = APIRouter(prefix="/api/bookmarks", tags=["bookmarks"])


class BMCreate(BaseModel):
    url: str
    title: str = ""
    description: str = ""
    tags: str = ""
    starred: bool = False
    icon: str = ""


class BMUpdate(BaseModel):
    url: str | None = None
    title: str | None = None
    description: str | None = None
    tags: str | None = None
    starred: bool | None = None
    icon: str | None = None


@router.get("")
async def list_bookmarks(q: str = "", tag: str = "", starred: bool = False, page: int = 1, limit: int = 100):
    db = await get_db()
    offset = (page - 1) * limit
    if q:
        rows = await db.execute_fetchall(
            "SELECT * FROM bookmarks WHERE title LIKE ? OR url LIKE ? OR description LIKE ? ORDER BY created_at DESC LIMIT ? OFFSET ?",
            (f"%{q}%", f"%{q}%", f"%{q}%", limit, offset)
        )
    elif tag:
        rows = await db.execute_fetchall(
            "SELECT * FROM bookmarks WHERE tags LIKE ? ORDER BY created_at DESC LIMIT ? OFFSET ?",
            (f"%{tag}%", limit, offset)
        )
    elif starred:
        rows = await db.execute_fetchall(
            "SELECT * FROM bookmarks WHERE starred = 1 ORDER BY created_at DESC LIMIT ? OFFSET ?",
            (limit, offset)
        )
    else:
        rows = await db.execute_fetchall(
            "SELECT * FROM bookmarks ORDER BY created_at DESC LIMIT ? OFFSET ?",
            (limit, offset)
        )
    return {"bookmarks": [dict(r) for r in rows]}


@router.post("")
async def create_bookmark(b: BMCreate):
    db = await get_db()
    now = time.time()
    favicon = f"https://www.google.com/s2/favicons?domain={b.url}&sz=32" if b.url.startswith('http') else ""
    cur = await db.execute(
        "INSERT INTO bookmarks (url, title, description, tags, favicon, starred, icon, created_at) VALUES (?,?,?,?,?,?,?,?)",
        (b.url, b.title or b.url, b.description, b.tags, favicon, int(b.starred), b.icon, now)
    )
    await db.commit()
    rows = await db.execute_fetchall("SELECT * FROM bookmarks WHERE id = ?", (cur.lastrowid,))
    return dict(rows[0])


@router.put("/{bid}")
async def update_bookmark(bid: int, b: BMUpdate):
    db = await get_db()
    existing = await db.execute_fetchall("SELECT * FROM bookmarks WHERE id = ?", (bid,))
    if not existing:
        raise HTTPException(404)
    updates = {}
    if b.url is not None: updates["url"] = b.url
    if b.title is not None: updates["title"] = b.title
    if b.description is not None: updates["description"] = b.description
    if b.tags is not None: updates["tags"] = b.tags
    if b.starred is not None: updates["starred"] = int(b.starred)
    if b.icon is not None: updates["icon"] = b.icon
    if updates:
        set_clause = ", ".join(f"{k} = ?" for k in updates)
        await db.execute(f"UPDATE bookmarks SET {set_clause} WHERE id = ?", (*updates.values(), bid))
        await db.commit()
    rows = await db.execute_fetchall("SELECT * FROM bookmarks WHERE id = ?", (bid,))
    return dict(rows[0])


@router.delete("/{bid}")
async def delete_bookmark(bid: int):
    db = await get_db()
    await db.execute("DELETE FROM bookmarks WHERE id = ?", (bid,))
    await db.commit()
    return {"status": "deleted"}


@router.get("/tags")
async def list_tags():
    db = await get_db()
    rows = await db.execute_fetchall("SELECT tags FROM bookmarks WHERE tags != ''")
    counts = {}
    for r in rows:
        for t in dict(r)["tags"].split(","):
            t = t.strip()
            if t:
                counts[t] = counts.get(t, 0) + 1
    return [{"name": k, "count": v} for k, v in sorted(counts.items(), key=lambda x: -x[1])]
