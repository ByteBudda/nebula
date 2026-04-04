import time
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_db

router = APIRouter(prefix="/api/speeddial", tags=["speeddial"])


class SpeedDialCreate(BaseModel):
    url: str
    title: str = ""


class SpeedDialUpdate(BaseModel):
    url: str | None = None
    title: str | None = None
    position: int | None = None


@router.get("")
async def list_speeddial():
    db = await get_db()
    rows = await db.execute_fetchall("SELECT * FROM speeddial ORDER BY position ASC, created_at ASC")
    return {"items": [dict(r) for r in rows]}


@router.post("")
async def create_speeddial(s: SpeedDialCreate):
    db = await get_db()
    now = time.time()
    rows = await db.execute_fetchall("SELECT MAX(position) as max_pos FROM speeddial")
    pos = (dict(rows[0])["max_pos"] or 0) + 1
    
    title = s.title
    if not title:
        from urllib.parse import urlparse
        title = urlparse(s.url).netloc or s.url
    
    favicon = "https://www.google.com/s2/favicons?domain=" + s.url.split('/')[2] if '://' in s.url else ""
    
    cur = await db.execute(
        "INSERT INTO speeddial (url, title, favicon, position, created_at) VALUES (?,?,?,?,?)",
        (s.url, title, favicon, pos, now)
    )
    await db.commit()
    rows = await db.execute_fetchall("SELECT * FROM speeddial WHERE id = ?", (cur.lastrowid,))
    return dict(rows[0])


@router.put("/{item_id}")
async def update_speeddial(item_id: int, s: SpeedDialUpdate):
    db = await get_db()
    existing = await db.execute_fetchall("SELECT * FROM speeddial WHERE id = ?", (item_id,))
    if not existing:
        raise HTTPException(404)
    
    updates = {}
    if s.url is not None: updates["url"] = s.url
    if s.title is not None: updates["title"] = s.title
    if s.position is not None: updates["position"] = s.position
    
    if updates:
        set_clause = ", ".join(f"{k} = ?" for k in updates)
        await db.execute(f"UPDATE speeddial SET {set_clause} WHERE id = ?", (*updates.values(), item_id))
        await db.commit()
    
    rows = await db.execute_fetchall("SELECT * FROM speeddial WHERE id = ?", (item_id,))
    return dict(rows[0])


@router.delete("/{item_id}")
async def delete_speeddial(item_id: int):
    db = await get_db()
    await db.execute("DELETE FROM speeddial WHERE id = ?", (item_id,))
    await db.commit()
    return {"status": "deleted"}