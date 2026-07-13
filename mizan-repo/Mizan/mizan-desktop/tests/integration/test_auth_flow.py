"""Integration tests for authentication flow.

Tests the complete authentication flow including:
- User creation
- Login with valid credentials
- Login with invalid credentials
- Account lockout after failed attempts
- Password change
- Session management
"""

from __future__ import annotations

import pytest

from mizan_desktop.domain.events import EventBus
from mizan_desktop.domain.exceptions import (
    AccountLockedException,
    InvalidCredentialsException,
    PasswordPolicyException,
)
from mizan_desktop.infrastructure.config.config_service import ConfigService
from mizan_desktop.infrastructure.database.connection.connection_manager import ConnectionManager
from mizan_desktop.infrastructure.database.migrations.migration_manager import MigrationManager
from mizan_desktop.infrastructure.database.models.base import BaseModel
from mizan_desktop.infrastructure.database.repositories.base import UnitOfWork
from mizan_desktop.infrastructure.security.auth_service import AuthService, RBACService
from mizan_desktop.infrastructure.security.user_service import UserService


@pytest.fixture
def test_db(temp_dir):
    """Create a test database with all tables."""
    config = ConfigService(config_dir=temp_dir)
    config.config.database.db_type = "sqlite"
    config.config.database.database = ":memory:"
    config.config.database.echo_queries = False

    conn_mgr = ConnectionManager(config)
    conn_mgr.initialize()

    # Create tables directly (no migrations for test)
    BaseModel.metadata.create_all(conn_mgr.engine)

    yield conn_mgr

    conn_mgr.close()


@pytest.fixture
def auth_service(test_db, event_bus):
    """Create an auth service with test database."""
    config = ConfigService(config_dir=test_db._config_service.config_dir)
    config.config.database.db_type = "sqlite"
    config.config.database.database = ":memory:"
    config.config.security.max_login_attempts = 3
    config.config.security.lockout_duration_minutes = 5
    config.config.security.min_password_length = 6
    config.config.security.session_timeout_minutes = 30

    return AuthService(config, event_bus)


@pytest.fixture
def user_service(event_bus):
    """Create a user management service."""
    return UserService(event_bus)


class TestAuthenticationFlow:
    def test_create_and_login_user(self, test_db, auth_service, user_service) -> None:
        """Test complete user creation and login flow."""
        with UnitOfWork(test_db.get_session()) as uow:
            # Create user
            user = user_service.create_user(
                uow, username="testuser", password="TestPass123!",
                email="test@test.com", display_name="Test User"
            )
            assert user.username == "testuser"

            # Login with correct password
            logged_in = auth_service.authenticate(uow, "testuser", "TestPass123!")
            assert logged_in.username == "testuser"

    def test_login_with_wrong_password(self, test_db, auth_service, user_service) -> None:
        """Test login fails with wrong password."""
        with UnitOfWork(test_db.get_session()) as uow:
            user_service.create_user(uow, username="testuser2", password="CorrectPass123!")

            with pytest.raises(InvalidCredentialsException):
                auth_service.authenticate(uow, "testuser2", "WrongPass123!")

    def test_account_lockout(self, test_db, auth_service, user_service) -> None:
        """Test account locks after max failed attempts."""
        with UnitOfWork(test_db.get_session()) as uow:
            user_service.create_user(uow, username="lockuser", password="CorrectPass123!")

            # Fail login multiple times
            for _ in range(3):
                try:
                    auth_service.authenticate(uow, "lockuser", "WrongPass123!")
                except InvalidCredentialsException:
                    pass

            # Next attempt should be locked
            with pytest.raises((AccountLockedException, InvalidCredentialsException)):
                auth_service.authenticate(uow, "lockuser", "CorrectPass123!")

    def test_password_change(self, test_db, auth_service, user_service) -> None:
        """Test password change functionality."""
        with UnitOfWork(test_db.get_session()) as uow:
            user = user_service.create_user(uow, username="pwuser", password="OldPass123!")

            # Change password
            auth_service.change_password(uow, user.id, "OldPass123!", "NewPass456!")

            # Login with new password
            logged_in = auth_service.authenticate(uow, "pwuser", "NewPass456!")
            assert logged_in.id == user.id

    def test_password_reuse_prevention(self, test_db, auth_service, user_service) -> None:
        """Test password history prevents reuse."""
        with UnitOfWork(test_db.get_session()) as uow:
            user = user_service.create_user(uow, username="reuseuser", password="FirstPass123!")

            # Change to new password
            auth_service.change_password(uow, user.id, "FirstPass123!", "SecondPass456!")

            # Try to change back to old password
            with pytest.raises(PasswordPolicyException):
                auth_service.change_password(uow, user.id, "SecondPass456!", "FirstPass123!")

    def test_check_permission(self, test_db, auth_service, user_service) -> None:
        """Test permission checking."""
        with UnitOfWork(test_db.get_session()) as uow:
            user = user_service.create_user(
                uow, username="permuser", password="Test123!",
                role_names=["user"]
            )

            # User should not have admin permission
            assert not auth_service.check_permission(user, "admin:access")

    def test_logout(self, test_db, auth_service, user_service) -> None:
        """Test logout functionality."""
        with UnitOfWork(test_db.get_session()) as uow:
            user = user_service.create_user(uow, username="logoutuser", password="Test123!")
            auth_service.logout(uow, user.id)
            # Should complete without error


class TestRBACFlow:
    def test_assign_role(self, test_db, user_service, event_bus) -> None:
        """Test role assignment."""
        rbac = RBACService(event_bus)

        with UnitOfWork(test_db.get_session()) as uow:
            # Create role first
            from mizan_desktop.infrastructure.security.user_service import RoleService
            role_svc = RoleService(event_bus)
            role = role_svc.create_role(uow, "test_role", "Test Role")

            # Create user
            user = user_service.create_user(uow, username="rbacuser", password="Test123!")

            # Assign role
            rbac.assign_role(uow, user.id, role.id, "admin")

            # Verify
            assert user.has_role("test_role")

    def test_revoke_role(self, test_db, user_service, event_bus) -> None:
        """Test role revocation."""
        rbac = RBACService(event_bus)

        with UnitOfWork(test_db.get_session()) as uow:
            from mizan_desktop.infrastructure.security.user_service import RoleService
            role_svc = RoleService(event_bus)
            role = role_svc.create_role(uow, "revoke_role", "Revoke Role")

            user = user_service.create_user(uow, username="revokeuser", password="Test123!")
            rbac.assign_role(uow, user.id, role.id, "admin")

            # Revoke
            rbac.revoke_role(uow, user.id, role.id, "admin")
            assert not user.has_role("revoke_role")
