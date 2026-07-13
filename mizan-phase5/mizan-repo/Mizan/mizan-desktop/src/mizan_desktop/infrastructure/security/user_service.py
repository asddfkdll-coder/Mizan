"""Mizan Desktop User Management Service.

Comprehensive user management with CRUD operations,
role assignment, permission management, and user lifecycle.
"""

from __future__ import annotations

import bcrypt
import logging
from datetime import datetime
from typing import Any

from mizan_desktop.domain.events import (
    EventBus,
    UserCreated,
    UserDeactivated,
    UserLocked,
    UserUnlocked,
    UserUpdated,
)
from mizan_desktop.domain.exceptions import (
    DuplicateEntityException,
    EntityNotFoundException,
    ValidationException,
)
from mizan_desktop.infrastructure.database.models.user import Group, Permission, Role, User
from mizan_desktop.infrastructure.database.repositories.base import UnitOfWork
from mizan_desktop.infrastructure.database.repositories.user_repository import (
    GroupRepository,
    PermissionRepository,
    RoleRepository,
    UserRepository,
)

logger = logging.getLogger("mizan.users")


class UserService:
    """User management service."""

    def __init__(self, event_bus: EventBus) -> None:
        self._event_bus = event_bus

    def create_user(
        self,
        uow: UnitOfWork,
        username: str,
        password: str,
        email: str = "",
        display_name: str = "",
        role_names: list[str] | None = None,
        created_by: str = "system",
    ) -> User:
        """Create a new user."""
        user_repo = UserRepository(uow.session)

        # Validate username uniqueness
        if user_repo.username_exists(username):
            raise DuplicateEntityException("User", "username", username)

        # Validate username format
        if not username or len(username) < 3:
            raise ValidationException("Username must be at least 3 characters.", "username")

        # Hash password
        password_hash = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

        # Create user
        user = User(
            username=username,
            email=email or None,
            display_name=display_name or None,
            password_hash=password_hash,
            password_changed_at=datetime.utcnow(),
            status="active",
            is_active=True,
        )

        # Assign roles
        if role_names:
            role_repo = RoleRepository(uow.session)
            for role_name in role_names:
                role = role_repo.get_by_name(role_name)
                if role:
                    user.roles.append(role)

        user_repo.add(user)

        self._event_bus.publish(UserCreated(
            user_id=user.id,
            username=username,
            email=email,
            role=", ".join(role_names or []),
            created_by=created_by,
        ))

        logger.info("User '%s' created by '%s'", username, created_by)
        return user

    def update_user(
        self,
        uow: UnitOfWork,
        user_id: str,
        updates: dict[str, Any],
        updated_by: str = "",
    ) -> User:
        """Update user information."""
        user_repo = UserRepository(uow.session)
        user = user_repo.get_by_id(user_id)

        changed_fields = []
        allowed_fields = {"email", "display_name", "username"}

        for key, value in updates.items():
            if key in allowed_fields and hasattr(user, key):
                old = getattr(user, key)
                if old != value:
                    setattr(user, key, value)
                    changed_fields.append(key)

        if changed_fields:
            user_repo.update(user)
            self._event_bus.publish(UserUpdated(
                user_id=user_id,
                changed_fields=changed_fields,
                updated_by=updated_by,
            ))

        return user

    def deactivate_user(self, uow: UnitOfWork, user_id: str, reason: str = "", deactivated_by: str = "") -> None:
        """Deactivate a user account."""
        user_repo = UserRepository(uow.session)
        user = user_repo.get_by_id(user_id)

        user.is_active = False
        user.status = "inactive"

        self._event_bus.publish(UserDeactivated(
            user_id=user_id,
            reason=reason,
            deactivated_by=deactivated_by,
        ))
        logger.info("User '%s' deactivated by '%s': %s", user.username, deactivated_by, reason)

    def activate_user(self, uow: UnitOfWork, user_id: str, activated_by: str = "") -> None:
        """Activate a user account."""
        user_repo = UserRepository(uow.session)
        user = user_repo.get_by_id(user_id)

        user.is_active = True
        user.status = "active"
        user.failed_login_attempts = 0

        logger.info("User '%s' activated by '%s'", user.username, activated_by)

    def lock_user(self, uow: UnitOfWork, user_id: str, reason: str = "", locked_by: str = "") -> None:
        """Lock a user account."""
        user_repo = UserRepository(uow.session)
        user = user_repo.get_by_id(user_id)

        user.is_locked = True
        user.lock_reason = reason
        user.lock_count += 1

        self._event_bus.publish(UserLocked(
            user_id=user_id,
            reason=reason,
            lock_duration_minutes=0,
            locked_by=locked_by,
        ))
        logger.info("User '%s' locked by '%s': %s", user.username, locked_by, reason)

    def unlock_user(self, uow: UnitOfWork, user_id: str, unlocked_by: str = "") -> None:
        """Unlock a user account."""
        user_repo = UserRepository(uow.session)
        user = user_repo.get_by_id(user_id)

        user.is_locked = False
        user.locked_until = None
        user.lock_reason = None
        user.failed_login_attempts = 0

        self._event_bus.publish(UserUnlocked(user_id=user_id, unlocked_by=unlocked_by))
        logger.info("User '%s' unlocked by '%s'", user.username, unlocked_by)

    def get_user(self, uow: UnitOfWork, user_id: str) -> User:
        """Get user by ID."""
        return UserRepository(uow.session).get_by_id(user_id)

    def get_user_by_username(self, uow: UnitOfWork, username: str) -> User | None:
        """Get user by username."""
        return UserRepository(uow.session).get_by_username(username)

    def list_users(self, uow: UnitOfWork, *, skip: int = 0, limit: int = 100) -> list[User]:
        """List all users."""
        return UserRepository(uow.session).get_all(skip=skip, limit=limit)

    def search_users(self, uow: UnitOfWork, query: str) -> list[User]:
        """Search users."""
        return UserRepository(uow.session).search_users(query)

    def update_preferences(self, uow: UnitOfWork, user_id: str, preferences: dict) -> None:
        """Update user preferences."""
        import json
        user_repo = UserRepository(uow.session)
        user = user_repo.get_by_id(user_id)

        current = {}
        if user.preferences:
            try:
                current = json.loads(user.preferences)
            except json.JSONDecodeError:
                pass

        current.update(preferences)
        user.preferences = json.dumps(current)


class RoleService:
    """Role management service."""

    def __init__(self, event_bus: EventBus) -> None:
        self._event_bus = event_bus

    def create_role(self, uow: UnitOfWork, name: str, display_name: str = "", description: str = "") -> Role:
        """Create a new role."""
        repo = RoleRepository(uow.session)

        if repo.get_by_name(name):
            raise DuplicateEntityException("Role", "name", name)

        role = Role(name=name, display_name=display_name, description=description)
        repo.add(role)
        logger.info("Role '%s' created", name)
        return role

    def list_roles(self, uow: UnitOfWork) -> list[Role]:
        """List all roles."""
        return RoleRepository(uow.session).get_all()

    def delete_role(self, uow: UnitOfWork, role_id: str) -> None:
        """Delete a non-system role."""
        repo = RoleRepository(uow.session)
        role = repo.get_by_id(role_id)

        if role.is_system:
            raise ValidationException("Cannot delete system roles.", "role")

        repo.delete(role_id)
        logger.info("Role '%s' deleted", role.name)


class PermissionService:
    """Permission management service."""

    def create_permission(
        self,
        uow: UnitOfWork,
        code: str,
        name: str = "",
        resource: str = "",
        action: str = "",
        description: str = "",
    ) -> Permission:
        """Create a new permission."""
        repo = PermissionRepository(uow.session)

        if repo.get_by_code(code):
            raise DuplicateEntityException("Permission", "code", code)

        perm = Permission(
            code=code,
            name=name,
            resource=resource,
            action=action,
            description=description,
        )
        repo.add(perm)
        logger.info("Permission '%s' created", code)
        return perm

    def list_permissions(self, uow: UnitOfWork) -> list[Permission]:
        """List all permissions."""
        return PermissionRepository(uow.session).get_all()

    def get_all_codes(self, uow: UnitOfWork) -> list[str]:
        """Get all permission codes."""
        return PermissionRepository(uow.session).get_all_codes()


class GroupService:
    """Group management service."""

    def create_group(self, uow: UnitOfWork, name: str, description: str = "") -> Group:
        """Create a new user group."""
        repo = GroupRepository(uow.session)

        if repo.get_by_name(name):
            raise DuplicateEntityException("Group", "name", name)

        group = Group(name=name, description=description)
        repo.add(group)
        logger.info("Group '%s' created", name)
        return group

    def add_user_to_group(self, uow: UnitOfWork, user_id: str, group_id: str) -> None:
        """Add a user to a group."""
        user_repo = UserRepository(uow.session)
        group_repo = GroupRepository(uow.session)

        user = user_repo.get_by_id(user_id)
        group = group_repo.get_by_id(group_id)

        if group not in user.groups:
            user.groups.append(group)

    def remove_user_from_group(self, uow: UnitOfWork, user_id: str, group_id: str) -> None:
        """Remove a user from a group."""
        user_repo = UserRepository(uow.session)
        group_repo = GroupRepository(uow.session)

        user = user_repo.get_by_id(user_id)
        group = group_repo.get_by_id(group_id)

        if group in user.groups:
            user.groups.remove(group)

    def list_groups(self, uow: UnitOfWork) -> list[Group]:
        """List all groups."""
        return GroupRepository(uow.session).get_all()
