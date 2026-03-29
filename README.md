# ☁️ Nebula

Your personal cloud. Self-hosted, private, all-in-one.

## Modules

- 📁 **Files** — Upload, download, preview, organize with folders
- 📝 **Notes** — Markdown editor with tags, search, folders
- 🔖 **Bookmarks** — Save links with tags, import from browser
- ✅ **Tasks** — Kanban board with drag-and-drop
- 🎬 **Media** — Stream movies/shows (TMDB catalog + torrent search)
- 🌐 **Proxy** — Browse through proxy for bypassing blocks
- 📊 **Dashboard** — Overview widgets, quick actions
- 🔐 **Auth** — Single sign-in for all modules

## Tech

- **Backend:** FastAPI + SQLite (aiosqlite)
- **Frontend:** Vanilla JS SPA with modular page loading
- **Real-time:** SSE for live updates
- **Storage:** Local filesystem + SQLite
- **Docker:** Single container, cross-platform

## Quick Start

```bash
docker compose up -d --build
```

Open: http://localhost:9000
Default login: admin / nebula
