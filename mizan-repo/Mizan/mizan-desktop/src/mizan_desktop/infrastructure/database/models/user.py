"""User, Role, and Permission Models.

Implements the identity and access management data model with:
- Users with status tracking
- Role-based access control (RBAC)
- Granular permissions
- User groups
- Profile and preferences
- Access history
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Table, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from mizan_desktop.infrastructure.database.models.base import BaseModel

if TYPE_CHECKING:
    from mizan_desktop.infrastructure.database.models.audit import AuditLogRecord


# ─── Association Tables ──────────────────────────────────────

user_roles = Table(
    "user_roles",
    BaseModel.metadata,
    Column("user_id", String(36), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("role_id", String(36), ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True),
)

role_permissions = Table(
    "role_permissions",
    BaseModel.metadata,
    Column("role_id", String(36), ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True),
    Column("permission_id", String(36), ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True),
)

user_groups = Table(
    "user_groups",
    BaseModel.metadata,
    Column("user_id", String(36), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("group_id", String(36), ForeignKey("groups.id", ondelete="CASCADE"), primary_key=True),
)

user_permissions = Table(
    "user_permissions",
    BaseModel.metadata,
    Column("user_id", String(36), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("permission_id", String(36), ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True),
)


# ─── User Model ──────────────────────────────────────────────

class User(BaseModel):
    """Application user entity."""
    __tablename__ = "users"
    __table_args__ = (UniqueConstraint("username", name="uq_users_username"),)

    username: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    email: Mapped[str | None] = mapped_column(String(320), nullable=True)
    display_name: Mapped[str | None] = mapped_column(String(200), nullable=True)

    # Password - stored as bcrypt hash
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    password_changed_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    password_history: Mapped[str | None] = mapped_column(Text, nullable=True)  # JSON list of previous hashes

    # Status
    status: Mapped[str] = mapped_column(String(20), default="active")  # active, inactive, locked, pending
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_locked: Mapped[bool] = mapped_column(Boolean, default=False)
    lock_reason: Mapped[str | None] = mapped_column(String(255), nullable=True)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    lock_count: Mapped[int] = mapped_column(Integer, default=0)

    # Security
    failed_login_attempts: Mapped[int] = mapped_column(Integer, default=0)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    last_login_ip: Mapped[str | None] = mapped_column(String(50), nullable=True)
    last_activity_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    # MFA
    mfa_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    mfa_secret: Mapped[str | None] = mapped_column(String(255), nullable=True)

    # Preferences (JSON)
    preferences: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Relationships
    roles: Mapped[list["Role"]] = relationship("Role", secondary=user_roles, back_populates="users")
    groups: Mapped[list["Group"]] = relationship("Group", secondary=user_groups, back_populates="users")
    direct_permissions: Mapped[list["Permission"]] = relationship(
        "Permission", secondary=user_permissions, back_populates="direct_users"
    )
    audit_logs: Mapped[list["AuditLogRecord"]] = relationship("AuditLogRecord", back_populates="user")

    @property
    def all_permissions(self) -> set[str]:
        """Get all permissions (from roles + direct)."""
        perms = set()
        for role in self.roles:
            for perm in role.permissions:
                perms.add(perm.code)
        for perm in self.direct_permissions:
            perms.add(perm.code)
        return perms

    def has_permission(self, permission_code: str) -> bool:
        """Check if user has a specific permission."""
        return permission_code in self.all_permissions

    def has_role(self, role_name: str) -> bool:
        """Check if user has a specific role."""
        return any(role.name == role_name for role in self.roles)

    def is_admin(self) -> bool:
        """Check if user is an administrator."""
        return self.has_role("admin") or self.has_role("super_admin")


# ─── Role Model ──────────────────────────────────────────────

class Role(BaseModel):
    """Role entity for RBAC."""
    __tablename__ = "roles"
    __table_args__ = (UniqueConstraint("name", name="uq_roles_name"),)

    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    display_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_system: Mapped[bool] = mapped_column(Boolean, default=False)  # Cannot be deleted
    priority: Mapped[int] = mapped_column(Integer, default=0)

    # Relationships
    users: Mapped[list[User]] = relationship("User", secondary=user_roles, back_populates="roles")
    permissions: Mapped[list["Permission"]] = relationship(
        "Permission", secondary=role_permissions, back_populates="roles"
    )


# ─── Permission Model ────────────────────────────────────────

class Permission(BaseModel):
    """Permission entity for granular access control."""
    __tablename__ = "permissions"
    __table_args__ = (UniqueConstraint("code", name="uq_permissions_code"),)

    code: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    resource: Mapped[str] = mapped_column(String(100), nullable=False)
    action: Mapped[str] = mapped_column(String(50), nullable=False)
    scope: Mapped[str] = mapped_column(String(20), default="global")  # global, resource, own

    # Relationships
    roles: Mapped[list[Role]] = relationship("Role", secondary=role_permissions, back_populates="permissions")
    direct_users: Mapped[list[User]] = relationship(
        "User", secondary=user_permissions, back_populates="direct_permissions"
    )


# ─── Group Model ─────────────────────────────────────────────

class Group(BaseModel):
    """User group entity."""
    __tablename__ = "groups"
    __table_args__ = (UniqueConstraint("name", name="uq_groups_name"),)

    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_system: Mapped[bool] = mapped_column(Boolean, default=False)

    # Relationships
    users: Mapped[list[User]] = relationship("User", secondary=user_groups, back_populates="groups")
