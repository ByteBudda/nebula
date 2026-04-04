import aiosqlite
import os
from pathlib import Path
from config import DB_PATH

DB: aiosqlite.Connection | None = None


async def get_db():
    global DB
    if DB is None:
        try:
            DB = await aiosqlite.connect(str(DB_PATH))
            DB.row_factory = aiosqlite.Row
            await DB.execute("PRAGMA journal_mode=WAL")
            await DB.execute("PRAGMA foreign_keys=ON")
        except Exception as e:
            # Fallback to /tmp
            fallback_path = f"/tmp/nebula_{os.getpid()}.db"
            DB = await aiosqlite.connect(fallback_path)
            DB.row_factory = aiosqlite.Row
    return DB


async def init_db():
    db = await get_db()

    # Files
    await db.execute("""
        CREATE TABLE IF NOT EXISTS files (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            path TEXT NOT NULL UNIQUE,
            size INTEGER DEFAULT 0,
            mime TEXT DEFAULT '',
            folder TEXT DEFAULT '/',
            created_at REAL NOT NULL,
            is_folder INTEGER DEFAULT 0
        )
    """)

    # Notes
    await db.execute("""
        CREATE TABLE IF NOT EXISTS notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            content TEXT DEFAULT '',
            folder TEXT DEFAULT '',
            tags TEXT DEFAULT '',
            created_at REAL NOT NULL,
            updated_at REAL NOT NULL
        )
    """)
    await db.execute("""
        CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts USING fts5(
            title, content, tags, content='notes', content_rowid='id'
        )
    """)
    await db.execute("""
        CREATE TRIGGER IF NOT EXISTS notes_ai AFTER INSERT ON notes BEGIN
            INSERT INTO notes_fts(rowid, title, content, tags) VALUES (new.id, new.title, new.content, new.tags);
        END
    """)
    await db.execute("""
        CREATE TRIGGER IF NOT EXISTS notes_ad AFTER DELETE ON notes BEGIN
            INSERT INTO notes_fts(notes_fts, rowid, title, content, tags) VALUES ('delete', old.id, old.title, old.content, old.tags);
        END
    """)
    await db.execute("""
        CREATE TRIGGER IF NOT EXISTS notes_au AFTER UPDATE ON notes BEGIN
            INSERT INTO notes_fts(notes_fts, rowid, title, content, tags) VALUES ('delete', old.id, old.title, old.content, old.tags);
            INSERT INTO notes_fts(rowid, title, content, tags) VALUES (new.id, new.title, new.content, new.tags);
        END
    """)

    # Bookmarks
    await db.execute("""
        CREATE TABLE IF NOT EXISTS bookmarks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            url TEXT NOT NULL,
            title TEXT NOT NULL DEFAULT '',
            description TEXT DEFAULT '',
            tags TEXT DEFAULT '',
            favicon TEXT DEFAULT '',
            starred INTEGER DEFAULT 0,
            icon TEXT DEFAULT '',
            created_at REAL NOT NULL
        )
    """)

    # Tasks (Kanban)
    await db.execute("""
        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            column TEXT DEFAULT 'todo',
            position INTEGER DEFAULT 0,
            color TEXT DEFAULT '',
            due_date TEXT DEFAULT '',
            priority INTEGER DEFAULT 0,
            created_at REAL NOT NULL,
            updated_at REAL NOT NULL
        )
    """)

    # File shares
    await db.execute("""
        CREATE TABLE IF NOT EXISTS shares (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            file_id INTEGER NOT NULL,
            token TEXT NOT NULL UNIQUE,
            password TEXT DEFAULT '',
            expires_at REAL,
            created_at REAL NOT NULL
        )
    """)

    # Speed Dial
    await db.execute("""
        CREATE TABLE IF NOT EXISTS speeddial (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            url TEXT NOT NULL,
            title TEXT DEFAULT '',
            favicon TEXT DEFAULT '',
            position INTEGER DEFAULT 0,
            created_at REAL NOT NULL
        )
    """)

    # Migrations for existing databases
    try:
        await db.execute("ALTER TABLE bookmarks ADD COLUMN icon TEXT DEFAULT ''")
    except:
        pass
    try:
        await db.execute("ALTER TABLE tasks ADD COLUMN priority INTEGER DEFAULT 0")
    except:
        pass

    await db.commit()


async def close_db():
    global DB
    if DB:
        await DB.close()
        DB = None
