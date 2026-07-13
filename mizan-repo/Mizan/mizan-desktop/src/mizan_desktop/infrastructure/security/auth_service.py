"""Mizan Desktop Authentication & Authorization Service.

Provides complete identity management with:
- Password-based authentication
- Password policy enforcement
- Account lockout protection
- Session management
- RBAC authorization
- Audit logging
"""

from __future__ import annotations

import bcrypt
import logging
import secrets
import time
from datetime import datetime, timedelta
from typing import Any

from mizan_desktop.domain.events import (
    EventBus,
    LoginFailed,
    PasswordChanged,
    UserAuthenticated,
    UserLocked,
    UserLoggedOut,
)
from mizan_desktop.domain.exceptions import (
    AccountInactiveException,
    AccountLockedException,
    AuthenticationException,
    InvalidCredentialsException,
    PasswordPolicyException,
    PermissionDeniedException,
    SessionExpiredException,
    SessionException,
)
from mizan_desktop.domain.value_objects import PasswordHash
from mizan_desktop.infrastructure.database.models.audit import AccessHistory, UserSession
from mizan_desktop.infrastructure.database.models.user import Permission, Role, User
from mizan_desktop.infrastructure.database.repositories.user_repository import (
    PermissionRepository,
    RoleRepository,
    UserRepository,
)
from mizan_desktop.infrastructure.database.repositories.base import UnitOfWork

logger = logging.getLogger("mizan.security")


class AuthService:
    """Authentication and authorization service."""

    def __init__(self, config_service: Any, event_bus: EventBus) -> None:
        self._config = config_service.config.security
        self._event_bus = event_bus

    def authenticate(
        self,
        uow: UnitOfWork,
        username: str,
        password: str,
        ip_address: str = "",
        user_agent: str = "",
    ) -> User:
        """Authenticate a user with username and password.

        Args:
            uow: Unit of work for database operations.
            username: The username to authenticate.
            password: The plaintext password.
            ip_address: Client IP address for logging.
            user_agent: Client user agent for logging.

        Returns:
            The authenticated User entity.

        Raises:
            InvalidCredentialsException: If credentials are invalid.
            AccountLockedException: If account is locked.
            AccountInactiveException: If account is inactive.
        """
        user_repo = UserRepository(uow.session)

        # Find user
        user = user_repo.get_by_username(username)
        if user is None:
            self._log_access(uow, username, "login", False, ip_address, "User not found")
            self._emit_login_failed(username, "User not found", ip_address)
            raise InvalidCredentialsException()

        # Check account status
        self._check_account_status(user)

        # Verify password
        if not self._verify_password(password, user.password_hash):
            user_repo.increment_failed_login(user.id)
            self._log_access(uow, username, "login", False, ip_address, "Invalid password")
            self._emit_login_failed(username, "Invalid password", ip_address, user.failed_login_attempts + 1)

            # Lock account if max attempts reached
            if user.failed_login_attempts >= self._config.max_login_attempts:
                self._lock_account(uow, user, "Too many failed login attempts")

            raise InvalidCredentialsException()

        # Success - reset failed attempts and update login info
        user_repo.reset_failed_login(user.id)
        user.last_login_at = datetime.utcnow()
        user.last_login_ip = ip_address
        user.last_activity_at = datetime.utcnow()

        # Log success
        self._log_access(uow, username, "login", True, ip_address)

        # Create session
        session = self._create_session(uow, user.id, ip_address, user_agent)

        # Emit event
        self._event_bus.publish(UserAuthenticated(
            user_id=user.id,
            username=user.username,
            auth_method="password",
            ip_address=ip_address,
        ))

        logger.info("User '%s' authenticated successfully", username)
        return user

    def logout(self, uow: UnitOfWork, user_id: str, session_token: str = "") -> None:
        """Log out a user."""
        # End session
        if session_token:
            session = uow.session.query(UserSession).filter_by(token=session_token).first()
            if session:
                session.is_active = False
                session.ended_at = datetime.utcnow()
                session.end_reason = "logout"

        self._event_bus.publish(UserLoggedOut(user_id=user_id, session_id=session_token))
        logger.info("User '%s' logged out", user_id)

    def change_password(
        self,
        uow: UnitOfWork,
        user_id: str,
        old_password: str,
        new_password: str,
        changed_by: str = "",
    ) -> None:
        """Change a user's password.

        Args:
            uow: Unit of work.
            user_id: The user ID.
            old_password: Current password for verification.
            new_password: New password to set.
            changed_by: Admin user ID if changed by admin.
        """
        user_repo = UserRepository(uow.session)
        user = user_repo.get_by_id(user_id)

        # Verify old password
        if changed_by != "admin" and not self._verify_password(old_password, user.password_hash):
            raise InvalidCredentialsException("Current password is incorrect.")

        # Validate new password
        self._validate_password_policy(new_password, user)

        # Check password history
        if self._is_password_reused(user, new_password):
            raise PasswordPolicyException("Cannot reuse a recent password.")

        # Hash and store new password
        new_hash = bcrypt.hashpw(new_password.encode(), bcrypt.gensalt(rounds=self._config.min_password_length)).decode()

        # Update password history
        history = self._get_password_history(user)
        history.append(user.password_hash)
        history = history[-self._config.prevent_password_reuse:]

        user.password_hash = new_hash
        user.password_changed_at = datetime.utcnow()
        user.password_history = "|".join(history)

        # Log
        self._log_access(uow, user.username, "password_change", True, details="Password changed")
        self._event_bus.publish(PasswordChanged(user_id=user_id, changed_by=changed_by or user_id))

        logger.info("Password changed for user '%s'", user.username)

    def reset_password(self, uow: UnitOfWork, user_id: str, new_password: str, admin_id: str) -> None:
        """Admin password reset."""
        self.change_password(uow, user_id, "", new_password, changed_by="admin")

    def check_permission(self, user: User, permission_code: str) -> bool:
        """Check if user has a specific permission."""
        if user.is_admin():
            return True
        return user.has_permission(permission_code)

    def require_permission(self, user: User, permission_code: str) -> None:
        """Require a permission, raising if not granted."""
        if not self.check_permission(user, permission_code):
            raise PermissionDeniedException(permission_code)

    def validate_session(self, uow: UnitOfWork, token: str) -> UserSession:
        """Validate a session token.

        Returns:
            The session if valid.

        Raises:
            SessionExpiredException: If session is expired.
            SessionException: If session is invalid.
        """
        session = uow.session.query(UserSession).filter_by(token=token, is_active=True).first()

        if session is None:
            raise SessionException("Invalid session token.")

        if session.expires_at < datetime.utcnow():
            session.is_active = False
            session.end_reason = "expired"
            raise SessionExpiredException()

        # Update last activity
        session.last_activity_at = datetime.utcnow()

        return session

    def _verify_password(self, plain: str, hashed: str) -> bool:
        """Verify a password against its hash."""
        return bcrypt.checkpw(plain.encode(), hashed.encode())

    def _check_account_status(self, user: User) -> None:
        """Check if account is in a valid state for authentication."""
        if not user.is_active:
            raise AccountInactiveException()

        if user.is_locked:
            if user.locked_until and user.locked_until > datetime.utcnow():
                remaining = int((user.locked_until - datetime.utcnow()).total_seconds() / 60)
                raise AccountLockedException(f"Account is locked. Try again in {remaining} minutes.")
            # Lock expired
            user.is_locked = False

    def _lock_account(self, uow: UnitOfWork, user: User, reason: str) -> None:
        """Lock a user account."""
        user.is_locked = True
        user.locked_until = datetime.utcnow() + timedelta(minutes=self._config.lockout_duration_minutes)
        user.lock_reason = reason
        user.lock_count += 1

        self._event_bus.publish(UserLocked(
            user_id=user.id,
            reason=reason,
            lock_duration_minutes=self._config.lockout_duration_minutes,
        ))
        logger.warning("Account locked for user '%s': %s", user.username, reason)

    def _validate_password_policy(self, password: str, user: User | None = None) -> None:
        """Validate password against configured policy."""
        violations = []

        if len(password) < self._config.min_password_length:
            violations.append(f"Must be at least {self._config.min_password_length} characters")

        if self._config.require_uppercase and not any(c.isupper() for c in password):
            violations.append("Must contain at least one uppercase letter")

        if self._config.require_lowercase and not any(c.islower() for c in password):
            violations.append("Must contain at least one lowercase letter")

        if self._config.require_digits and not any(c.isdigit() for c in password):
            violations.append("Must contain at least one digit")

        if self._config.require_special_chars and not any(c in "!@#$%^&*()_+-=[]{}|;:,.<>?" for c in password):
            violations.append("Must contain at least one special character")

        if violations:
            raise PasswordPolicyException("Password does not meet policy requirements.", violations)

    def _is_password_reused(self, user: User, password: str) -> bool:
        """Check if password was recently used."""
        if not user.password_history:
            return False
        history = user.password_history.split("|")
        for old_hash in history:
            if bcrypt.checkpw(password.encode(), old_hash.encode()):
                return True
        return False

    def _get_password_history(self, user: User) -> list[str]:
        """Get password history as list."""
        if not user.password_history:
            return []
        return user.password_history.split("|")

    def _create_session(self, uow: UnitOfWork, user_id: str, ip: str, ua: str) -> UserSession:
        """Create a new user session."""
        token = secrets.token_urlsafe(32)
        expiry = datetime.utcnow() + timedelta(minutes=self._config.session_timeout_minutes)

        session = UserSession(
            user_id=user_id,
            token=token,
            ip_address=ip,
            user_agent=ua,
            expires_at=expiry,
        )
        uow.session.add(session)
        return session

    def _log_access(self, uow: UnitOfWork, username: str, action: str, success: bool, ip: str = "", details: str = "") -> None:
        """Log access history entry."""
        entry = AccessHistory(
            user_id="",  # Will be looked up
            action=action,
            ip_address=ip,
            success=success,
            details=details,
        )
        uow.session.add(entry)

    def _emit_login_failed(self, username: str, reason: str, ip: str, attempt: int = 0) -> None:
        """Emit login failed event."""
        self._event_bus.publish(LoginFailed(
            username=username,
            reason=reason,
            attempt_number=attempt,
            ip_address=ip,
        ))


class RBACService:
    """Role-Based Access Control service."""

    def __init__(self, event_bus: EventBus) -> None:
        self._event_bus = event_bus

    def assign_role(self, uow: UnitOfWork, user_id: str, role_id: str, assigned_by: str) -> None:
        """Assign a role to a user."""
        from mizan_desktop.domain.events import RoleAssigned
        user = UserRepository(uow.session).get_by_id(user_id)
        role = RoleRepository(uow.session).get_by_id(role_id)

        if role not in user.roles:
            user.roles.append(role)
            self._event_bus.publish(RoleAssigned(user_id=user_id, role_id=role_id, assigned_by=assigned_by))

    def revoke_role(self, uow: UnitOfWork, user_id: str, role_id: str, revoked_by: str) -> None:
        """Revoke a role from a user."""
        from mizan_desktop.domain.events import RoleRevoked
        user = UserRepository(uow.session).get_by_id(user_id)
        role = RoleRepository(uow.session).get_by_id(role_id)

        if role in user.roles:
            user.roles.remove(role)
            self._event_bus.publish(RoleRevoked(user_id=user_id, role_id=role_id, revoked_by=revoked_by))

    def grant_permission(self, uow: UnitOfWork, role_id: str, permission_id: str, granted_by: str) -> None:
        """Grant a permission to a role."""
        from mizan_desktop.domain.events import PermissionGranted
        role = RoleRepository(uow.session).get_by_id(role_id)
        perm = PermissionRepository(uow.session).get_by_id(permission_id)

        if perm not in role.permissions:
            role.permissions.append(perm)
            self._event_bus.publish(PermissionGranted(
                grantee_type="role", grantee_id=role_id,
                permission=perm.code, granted_by=granted_by,
            ))

    def revoke_permission(self, uow: UnitOfWork, role_id: str, permission_id: str, revoked_by: str) -> None:
        """Revoke a permission from a role."""
        from mizan_desktop.domain.events import PermissionRevoked
        role = RoleRepository(uow.session).get_by_id(role_id)
        perm = PermissionRepository(uow.session).get_by_id(permission_id)

        if perm in role.permissions:
            role.permissions.remove(perm)
            self._event_bus.publish(PermissionRevoked(
                grantee_type="role", grantee_id=role_id,
                permission=perm.code, revoked_by=revoked_by,
            ))
