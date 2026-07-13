"""Audit Log and Session Models.

Provides comprehensive audit trail and session management.
"""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from mizan_desktop.infrastructure.database.models.base import BaseModel

if TYPE_CHECKING:
    from mizan_desktop.infrastructure.database.models.user import User


class AuditLogRecord(BaseModel):
    """Audit log entry for tracking all significant actions."""
    __tablename__ = "audit_logs"

    action: Mapped[str] = mapped_column(String(100), nullable=False)
    category: Mapped[str] = mapped_column(String(50), default="general")  # auth, user, data, system, security
    severity: Mapped[str] = mapped_column(String(20), default="info")  # debug, info, warning, error, critical

    # Actor
    user_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id"), nullable=True)
    username: Mapped[str | None] = mapped_column(String(100), nullable=True)
    ip_address: Mapped[str | None] = mapped_column(String(50), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # Target
    resource_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    resource_id: Mapped[str | None] = mapped_column(String(100), nullable=True)

    # Result
    result: Mapped[str] = mapped_column(String(20), default="success")  # success, failure
    details: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Relationship
    user: Mapped[User | None] = relationship("User", back_populates="audit_logs")


class UserSession(BaseModel):
    """User session tracking."""
    __tablename__ = "user_sessions"

    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    token: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)

    # Session info
    ip_address: Mapped[str | None] = mapped_column(String(50), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(String(500), nullable=True)
    device_info: Mapped[str | None] = mapped_column(String(255), nullable=True)

    # Timestamps
    started_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    last_activity_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    # Status
    is_active: Mapped[bool] = mapped_column(default=True)
    end_reason: Mapped[str | None] = mapped_column(String(50), nullable=True)  # logout, expired, revoked, timeout


class AccessHistory(BaseModel):
    """Detailed access history for users."""
    __tablename__ = "access_history"

    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    action: Mapped[str] = mapped_column(String(50), nullable=False)  # login, logout, password_change, lock, unlock
    ip_address: Mapped[str | None] = mapped_column(String(50), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(String(500), nullable=True)
    success: Mapped[bool] = mapped_column(default=True)
    details: Mapped[str | None] = mapped_column(Text, nullable=True)
