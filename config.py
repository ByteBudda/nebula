import os
import time
import json
import hashlib
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).parent
DB_PATH = BASE_DIR / "nebula.db"
UPLOADS_DIR = BASE_DIR / "uploads"
CONFIG_PATH = BASE_DIR / "config.json"

UPLOADS_DIR.mkdir(exist_ok=True)
DB_PATH.parent.mkdir(exist_ok=True)


class Config:
    def __init__(self):
        self.admin_user = "admin"
        self.admin_pass_hash = hashlib.sha256(b"nebula").hexdigest()
        self.secret_key = secrets.token_hex(32)
        self.upload_max_size = 500 * 1024 * 1024  # 500MB
        self.tmdb_key = ""
        self.proxy_host = ""
        self.proxy_port = 0
        self.proxy_type = "http"
        self._load()

    def _load(self):
        if CONFIG_PATH.exists():
            try:
                data = json.loads(CONFIG_PATH.read_text())
                for k, v in data.items():
                    if hasattr(self, k):
                        setattr(self, k, v)
            except Exception:
                pass

    def save(self):
        data = {
            "admin_user": self.admin_user,
            "admin_pass_hash": self.admin_pass_hash,
            "secret_key": self.secret_key,
            "upload_max_size": self.upload_max_size,
            "tmdb_key": self.tmdb_key,
            "proxy_host": self.proxy_host,
            "proxy_port": self.proxy_port,
            "proxy_type": self.proxy_type,
        }
        CONFIG_PATH.write_text(json.dumps(data, indent=2))

    def check_pass(self, password: str) -> bool:
        return hashlib.sha256(password.encode()).hexdigest() == self.admin_pass_hash

    def set_pass(self, password: str):
        self.admin_pass_hash = hashlib.sha256(password.encode()).hexdigest()
        self.save()


config = Config()
