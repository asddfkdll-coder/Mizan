"""Tests for the exception hierarchy."""

from __future__ import annotations

import pytest

from mizan_desktop.core.application.container import (
    CircularDependencyError,
    ServiceNotRegisteredError,
)
from mizan_desktop.domain.exceptions import (
    AccountInactiveException,
    AccountLockedException,
    AuthenticationException,
    AuthorizationException,
    BusinessRuleException,
    CommandException,
    ConfigurationException,
    ConnectionException,
    DatabaseException,
    DomainException,
    DuplicateEntityException,
    EntityNotFoundException,
    InfrastructureException,
    InvalidCredentialsException,
    MizanException,
    PermissionDeniedException,
    PluginException,
    ServiceException,
    SessionException,
    ValidationException,
)


class TestMizanException:
    def test_basic_exception(self) -> None:
        exc = MizanException("Test error", code="TEST_001")
        assert str(exc) == "[TEST_001] Test error"
        assert exc.code == "TEST_001"

    def test_exception_with_details(self) -> None:
        exc = MizanException("Test error", code="TEST_001", details={"key": "value"})
        assert "key" in str(exc)


class TestDomainExceptions:
    def test_validation_exception(self) -> None:
        exc = ValidationException("Invalid field", field="email")
        assert exc.code == "VALIDATION_ERROR"
        assert "email" in str(exc)

    def test_entity_not_found(self) -> None:
        exc = EntityNotFoundException("User", "123")
        assert "User" in str(exc)
        assert "123" in str(exc)
        assert exc.code == "ENTITY_NOT_FOUND"

    def test_duplicate_entity(self) -> None:
        exc = DuplicateEntityException("User", "username", "test")
        assert "already exists" in str(exc)
        assert exc.code == "DUPLICATE_ENTITY"

    def test_business_rule(self) -> None:
        exc = BusinessRuleException("Rule violated", rule="min_balance")
        assert "Rule violated" in str(exc)
        assert exc.code == "BUSINESS_RULE_ERROR"


class TestSecurityExceptions:
    def test_invalid_credentials(self) -> None:
        exc = InvalidCredentialsException()
        assert exc.code == "INVALID_CREDENTIALS"

    def test_account_locked(self) -> None:
        exc = AccountLockedException("Locked for 30 minutes")
        assert exc.code == "ACCOUNT_LOCKED"

    def test_account_inactive(self) -> None:
        exc = AccountInactiveException()
        assert exc.code == "ACCOUNT_INACTIVE"

    def test_permission_denied(self) -> None:
        exc = PermissionDeniedException("users:write")
        assert "users:write" in str(exc)
        assert exc.code == "PERMISSION_DENIED"


class TestInfrastructureExceptions:
    def test_connection_exception(self) -> None:
        exc = ConnectionException("Failed to connect", dsn="sqlite:///test.db")
        assert exc.code == "DB_CONNECTION_ERROR"

    def test_configuration_exception(self) -> None:
        exc = ConfigurationException("Missing key", key="database.host")
        assert exc.code == "CONFIG_ERROR"
        assert "database.host" in str(exc)

    def test_plugin_exception(self) -> None:
        exc = PluginException("Failed to load", plugin="test_plugin")
        assert "test_plugin" in str(exc)


class TestApplicationExceptions:
    def test_command_exception(self) -> None:
        exc = CommandException("Command failed", command="create_user")
        assert exc.code == "COMMAND_ERROR"

    def test_service_exception(self) -> None:
        exc = ServiceException("Service error", service="auth")
        assert exc.code == "SERVICE_ERROR"


class TestDIExceptions:
    def test_service_not_registered(self) -> None:
        exc = ServiceNotRegisteredError("TestService")
        assert "TestService" in str(exc)

    def test_circular_dependency(self) -> None:
        exc = CircularDependencyError("ServiceA")
        assert "ServiceA" in str(exc)
