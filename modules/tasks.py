import time
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_db

router = APIRouter(prefix="/api/tasks", tags=["tasks"])

COLUMNS = ["todo", "doing", "done"]


class TaskCreate(BaseModel):
    title: str
    description: str = ""
    column: str = "todo"
    color: str = ""
    due_date: str = ""
    priority: int = 0


class TaskUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    column: str | None = None
    position: int | None = None
    color: str | None = None
    due_date: str | None = None
    priority: int | None = None


@router.get("")
async def list_tasks():
    db = await get_db()
    rows = await db.execute_fetchall("SELECT * FROM tasks ORDER BY priority DESC, position ASC, created_at ASC")
    tasks = [dict(r) for r in rows]
    board = {col: [] for col in COLUMNS}
    for t in tasks:
        col = t["column"] if t["column"] in COLUMNS else "todo"
        board[col].append(t)
    return board


@router.post("")
async def create_task(t: TaskCreate):
    db = await get_db()
    now = time.time()
    col = t.column if t.column in COLUMNS else "todo"
    rows = await db.execute_fetchall(
        "SELECT MAX(position) as max_pos FROM tasks WHERE column = ?", (col,)
    )
    pos = (dict(rows[0])["max_pos"] or 0) + 1

    cur = await db.execute(
        "INSERT INTO tasks (title, description, column, position, color, due_date, priority, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)",
        (t.title, t.description, col, pos, t.color, t.due_date, t.priority, now, now)
    )
    await db.commit()
    rows = await db.execute_fetchall("SELECT * FROM tasks WHERE id = ?", (cur.lastrowid,))
    return dict(rows[0])


@router.put("/{task_id}")
async def update_task(task_id: int, t: TaskUpdate):
    db = await get_db()
    existing = await db.execute_fetchall("SELECT * FROM tasks WHERE id = ?", (task_id,))
    if not existing:
        raise HTTPException(404)

    updates = {}
    if t.title is not None: updates["title"] = t.title
    if t.description is not None: updates["description"] = t.description
    if t.column is not None and t.column in COLUMNS: updates["column"] = t.column
    if t.position is not None: updates["position"] = t.position
    if t.color is not None: updates["color"] = t.color
    if t.due_date is not None: updates["due_date"] = t.due_date
    if t.priority is not None: updates["priority"] = t.priority
    updates["updated_at"] = time.time()

    if updates:
        set_clause = ", ".join(f"{k} = ?" for k in updates)
        await db.execute(f"UPDATE tasks SET {set_clause} WHERE id = ?", (*updates.values(), task_id))
        await db.commit()

    rows = await db.execute_fetchall("SELECT * FROM tasks WHERE id = ?", (task_id,))
    return dict(rows[0])


@router.delete("/{task_id}")
async def delete_task(task_id: int):
    db = await get_db()
    await db.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
    await db.commit()
    return {"status": "deleted"}
