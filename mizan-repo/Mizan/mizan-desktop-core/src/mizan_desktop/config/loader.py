"""Configuration loader using Pydantic BaseSettings (stub)
"""
from pydantic import BaseSettings

class AppSettings(BaseSettings):
    app_name: str = "mizan-desktop-core"
    dry_run: bool = True

    class Config:
        env_file = ".env"
