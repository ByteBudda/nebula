# ☁️ Nebula

Your personal cloud. Self-hosted, private, all-in-one.

## Overview

Nebula is a self-hosted web application that combines file management, note-taking, bookmarks, task management, and more in a single, easy-to-deploy package.

**Demo:** Open http://localhost:9000 after starting

## Features

### 📁 Files
- Upload, download, preview files
- Organize with folders
- Drag & drop support
- File type icons

### 📝 Notes
- Markdown editor
- Tags support
- Folder organization
- Search functionality

### 🔖 Bookmarks
- Save links with tags
- Import from browser (JSON)
- Quick search
- Favicon previews

### ✅ Tasks
- Kanban board (To Do / In Progress / Done)
- Drag & drop cards
- Create, edit, delete tasks

### 🌐 Proxy
- Browse blocked sites
- Configurable proxy settings
- Support for HTTP/SOCKS proxies

### 📊 Dashboard
- Overview widgets
- Quick actions
- System stats

### 🔐 Authentication
- Single sign-in for all modules
- Secure session management

## Tech Stack

- **Backend:** Python 3.11 + FastAPI
- **Database:** SQLite (aiosqlite)
- **Frontend:** Vanilla JavaScript SPA
- **Real-time:** Server-Sent Events (SSE)
- **Deployment:** Docker

## Requirements

- Python 3.11+
- Docker & Docker Compose
- 512MB RAM minimum
- 1GB+ disk space

## Installation

### Quick Start (Docker)

```bash
# Clone the repo
git clone https://github.com/ByteBudda/nebula.git
cd nebula

# Build and run
docker compose up -d --build

# Open in browser
open http://localhost:9000
```

### Manual Setup

```bash
# Create virtual environment
python -m venv venv
source venv/bin/activate  # Linux/Mac
# or: venv\Scripts\activate  # Windows

# Install dependencies
pip install -r requirements.txt

# Run the server
python server.py

# Open http://localhost:9000
```

### Default Credentials

- **Username:** admin
- **Password:** nebula

> ⚠️ Change the default password after first login!

## Configuration

Configuration is stored in `config.json`:

```json
{
  "admin_user": "admin",
  "admin_pass_hash": "<sha256_hash>",
  "secret_key": "<random_key>",
  "upload_max_size": 524288000,
  "tmdb_key": "",
  "proxy_host": "",
  "proxy_port": 0,
  "proxy_type": "http"
}
```

### Changing Password

1. Edit `config.json`
2. Set new password hash (SHA256)
3. Restart the server

Or use the web interface (if available).

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 9000 |
| `HOST` | Server host | 0.0.0.0 |
| `SECRET_KEY` | Session secret | auto-generated |

## Project Structure

```
nebula/
├── server.py          # Main FastAPI application
├── config.py          # Configuration management
├── database.py        # SQLite database utilities
├── modules/           # Feature modules
│   ├── files.py       # File management
│   ├── notes.py       # Notes/Markdown
│   ├── bookmarks.py   # Bookmark manager
│   ├── tasks.py       # Kanban tasks
│   └── speeddial.py   # Speed dial bookmarks
├── static/            # Frontend assets
│   ├── index.html    # Main HTML
│   ├── css/style.css # Styles
│   └── js/app.js     # Frontend JS
├── uploads/           # Uploaded files
├── nebula.db         # SQLite database
├── dockerfile        # Docker image definition
├── docker-compose.yml# Docker Compose config
├── requirements.txt  # Python dependencies
└── README.md         # This file
```

## API Endpoints

### Authentication
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout
- `GET /api/auth/status` - Session status

### Files
- `GET /api/files` - List files
- `POST /api/files/upload` - Upload file
- `DELETE /api/files/{id}` - Delete file
- `GET /api/files/{id}/download` - Download file

### Notes
- `GET /api/notes` - List notes
- `POST /api/notes` - Create note
- `PUT /api/notes/{id}` - Update note
- `DELETE /api/notes/{id}` - Delete note

### Bookmarks
- `GET /api/bookmarks` - List bookmarks
- `POST /api/bookmarks` - Add bookmark
- `DELETE /api/bookmarks/{id}` - Delete bookmark

### Tasks
- `GET /api/tasks` - List tasks
- `POST /api/tasks` - Create task
- `PUT /api/tasks/{id}` - Update task
- `DELETE /api/tasks/{id}` - Delete task
- `PUT /api/tasks/{id}/move` - Move to column

### Dashboard
- `GET /api/dashboard/stats` - Get stats

## Docker

### Build
```bash
docker build -t nebula .
```

### Run
```bash
docker run -d -p 9000:9000 -v nebula_data:/app nebula
```

### Compose
```yaml
version: '3'
services:
  nebula:
    build: .
    ports:
      - "9000:9000"
    volumes:
      - nebula_data:/app
    restart: unless-stopped
```

## Troubleshooting

### "Database locked" error
- Ensure only one instance is running
- Check file permissions

### Login not working
- Verify credentials (admin/nebula default)
- Check browser cookies enabled

### Port already in use
- Change port in `config.py` or docker-compose.yml

### Upload failing
- Check `upload_max_size` in config
- Verify disk space

## Security Notes

- Change default password immediately
- Use HTTPS in production (reverse proxy)
- Keep `config.json` private
- Regular backups of `nebula.db`

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make changes
4. Submit a pull request

## License

MIT License

## Author

ByteBudda