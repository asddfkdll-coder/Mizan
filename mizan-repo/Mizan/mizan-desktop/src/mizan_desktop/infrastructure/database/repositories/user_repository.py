"""User, Role, Permission, and Group Repositories.

Concrete repository implementations for identity management.
"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from mizan_desktop.infrastructure.database.models.user import User, Role, Permission, Group
from mizan_desktop.infrastructure.database.repositories.base import BaseRepository


class UserRepository(BaseRepository[User]):
    """Repository for User entity."""

    @property
    def _model_class(self) -> type[User]:
        return User

    def get_by_username(self, username: str) -> User | None:
        """Get user by username."""
        stmt = select(User).where(User.username == username)
        return self._session.scalar(stmt)

    def get_by_email(self, email: str) -> User | None:
        """Get user by email."""
        stmt = select(User).where(User.email == email)
        return self._session.scalar(stmt)

    def get_with_roles(self, user_id: str) -> User:
        """Get user with roles eagerly loaded."""
        stmt = select(User).where(User.id == user_id).options(joinedload(User.roles))
        return self._session.scalar(stmt)

    def get_active_users(self, *, skip: int = 0, limit: int = 100) -> list[User]:
        """Get all active users."""
        stmt = select(User).where(User.is_active == True).offset(skip).limit(limit)
        return list(self._session.scalars(stmt))

    def get_locked_users(self) -> list[User]:
        """Get all locked users."""
        stmt = select(User).where(User.is_locked == True)
        return list(self._session.scalars(stmt))

    def search_users(self, query: str, *, skip: int = 0, limit: int = 100) -> list[User]:
        """Search users by username, email, or display name."""
        stmt = select(User).where(
            (User.username.ilike(f"%{query}%")) |
            (User.email.ilike(f"%{query}%")) |
            (User.display_name.ilike(f"%{query}%"))
        ).offset(skip).limit(limit)
        return list(self._session.scalars(stmt))

    def username_exists(self, username: str) -> bool:
        """Check if username already exists."""
        stmt = select(User).where(User.username == username)
        return self._session.scalar(stmt) is not None

    def increment_failed_login(self, user_id: str) -> None:
        """Increment failed login attempts for a user."""
        user = self.get_by_id(user_id)
        user.failed_login_attempts += 1
        self._session.flush()

    def reset_failed_login(self, user_id: str) -> None:
        """Reset failed login attempts for a user."""
        user = self.get_by_id(user_id)
        user.failed_login_attempts = 0
        self._session.flush()


class RoleRepository(BaseRepository[Role]):
    """Repository for Role entity."""

    @property
    def _model_class(self) -> type[Role]:
        return Role

    def get_by_name(self, name: str) -> Role | None:
        """Get role by name."""
        stmt = select(Role).where(Role.name == name)
        return self._session.scalar(stmt)

    def get_system_roles(self) -> list[Role]:
        """Get all system roles."""
        stmt = select(Role).where(Role.is_system == True)
        return list(self._session.scalars(stmt))

    def get_with_permissions(self, role_id: str) -> Role:
        """Get role with permissions eagerly loaded."""
        stmt = select(Role).where(Role.id == role_id).options(joinedload(Role.permissions))
        return self._session.scalar(stmt)


class PermissionRepository(BaseRepository[Permission]):
    """Repository for Permission entity."""

    @property
    def _model_class(self) -> type[Permission]:
        return Permission

    def get_by_code(self, code: str) -> Permission | None:
        """Get permission by code."""
        stmt = select(Permission).where(Permission.code == code)
        return self._session.scalar(stmt)

    def get_by_resource(self, resource: str) -> list[Permission]:
        """Get all permissions for a resource."""
        stmt = select(Permission).where(Permission.resource == resource)
        return list(self._session.scalars(stmt))

    def get_all_codes(self) -> list[str]:
        """Get all permission codes."""
        stmt = select(Permission.code)
        return [row[0] for row in self._session.execute(stmt)]


class GroupRepository(BaseRepository[Group]):
    """Repository for Group entity."""

    @property
    def _model_class(self) -> type[Group]:
        return Group

    def get_by_name(self, name: str) -> Group | None:
        """Get group by name."""
        stmt = select(Group).where(Group.name == name)
        return self._session.scalar(stmt)

    def get_with_users(self, group_id: str) -> Group:
        """Get group with users eagerly loaded."""
        stmt = select(Group).where(Group.id == group_id).options(joinedload(Group.users))
        return self._session.scalar(stmt)
