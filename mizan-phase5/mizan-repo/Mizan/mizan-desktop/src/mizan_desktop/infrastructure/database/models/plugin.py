"""Plugin Database Model.

Stores plugin metadata and state in the database.
"""

from __future__ import annotations

from sqlalchemy import Boolean, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from mizan_desktop.infrastructure.database.models.base import BaseModel


class PluginRecord(BaseModel):
    """Plugin installation record."""
    __tablename__ = "plugins"

    plugin_id: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    version: Mapped[str] = mapped_column(String(50), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    author: Mapped[str | None] = mapped_column(String(200), nullable=True)
    license: Mapped[str | None] = mapped_column(String(100), nullable=True)

    # Installation
    install_path: Mapped[str] = mapped_column(String(500), nullable=False)
    entry_point: Mapped[str] = mapped_column(String(255), nullable=False)

    # Status
    status: Mapped[str] = mapped_column(String(20), default="installed")  # installed, active, error
    is_system: Mapped[bool] = mapped_column(Boolean, default=False)

    # Dependencies
    dependencies: Mapped[str | None] = mapped_column(Text, nullable=True)  # JSON list
    permissions: Mapped[str | None] = mapped_column(Text, nullable=True)  # JSON list

    # API compatibility
    api_version: Mapped[str] = mapped_column(String(20), default="1.0")
    min_platform_version: Mapped[str | None] = mapped_column(String(20), nullable=True)
    max_platform_version: Mapped[str | None] = mapped_column(String(20), nullable=True)

    # Resource limits
    max_memory_mb: Mapped[int | None] = mapped_column(Integer, nullable=True)
    timeout_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)

    # Error tracking
    last_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    error_count: Mapped[int] = mapped_column(Integer, default=0)
