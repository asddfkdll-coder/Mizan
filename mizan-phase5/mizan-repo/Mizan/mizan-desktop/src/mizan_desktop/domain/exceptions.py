"""Mizan Desktop Exception Hierarchy.

All application exceptions derive from MizanException.
This provides a unified error handling strategy across all layers.

Hierarchy:
    MizanException (base)
    ├── DomainException (business rule violations)
    │   ├── ValidationException
    │   ├── BusinessRuleException
    │   └── EntityNotFoundException
    ├── ApplicationException (application layer)
    │   ├── CommandException
    │   ├── QueryException
    │   └── ServiceException
    ├── InfrastructureException (technical failures)
    │   ├── DatabaseException
    │   │   ├── ConnectionException
    │   │   ├── TransactionException
    │   │   └── MigrationException
    │   ├── SecurityException
    │   │   ├── AuthenticationException
    │   │   ├── AuthorizationException
    │   │   ├── PasswordPolicyException
    │   │   └── SessionException
    │   ├── ConfigurationException
    │   ├── PluginException
    │   └── NetworkException
    └── PresentationException (UI layer)
        ├── ViewException
        └── DialogException
"""

from __future__ import annotations

from typing import Any


class MizanException(Exception):
    """Base exception for all Mizan Desktop errors.

    Attributes:
        message: Human-readable error message.
        code: Machine-readable error code.
        details: Additional error context.
    """

    def __init__(
        self,
        message: str,
        *,
        code: str = "MIZAN_ERROR",
        details: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.details = details or {}

    def __str__(self) -> str:
        if self.details:
            return f"[{self.code}] {self.message} | Details: {self.details}"
        return f"[{self.code}] {self.message}"


# ═══════════════════════════════════════════════════════════════
# DOMAIN EXCEPTIONS
# ═══════════════════════════════════════════════════════════════

class DomainException(MizanException):
    """Base for all domain/business rule violations."""

    def __init__(self, message: str, *, code: str = "DOMAIN_ERROR", details: dict | None = None) -> None:
        super().__init__(message, code=code, details=details)


class ValidationException(DomainException):
    """Raised when input validation fails."""

    def __init__(self, message: str, field: str | None = None, *, details: dict | None = None) -> None:
        d = details or {}
        if field:
            d["field"] = field
        super().__init__(message, code="VALIDATION_ERROR", details=d)


class BusinessRuleException(DomainException):
    """Raised when a business rule is violated."""

    def __init__(self, message: str, rule: str | None = None, *, details: dict | None = None) -> None:
        d = details or {}
        if rule:
            d["rule"] = rule
        super().__init__(message, code="BUSINESS_RULE_ERROR", details=d)


class EntityNotFoundException(DomainException):
    """Raised when a requested entity does not exist."""

    def __init__(self, entity_type: str, identifier: Any, *, details: dict | None = None) -> None:
        d = details or {}
        d["entity_type"] = entity_type
        d["identifier"] = str(identifier)
        super().__init__(
            f"{entity_type} with identifier '{identifier}' not found.",
            code="ENTITY_NOT_FOUND",
            details=d,
        )


class DuplicateEntityException(DomainException):
    """Raised when attempting to create a duplicate entity."""

    def __init__(self, entity_type: str, field: str, value: Any, *, details: dict | None = None) -> None:
        d = details or {}
        d["entity_type"] = entity_type
        d["field"] = field
        d["value"] = str(value)
        super().__init__(
            f"{entity_type} with {field}='{value}' already exists.",
            code="DUPLICATE_ENTITY",
            details=d,
        )


# ═══════════════════════════════════════════════════════════════
# APPLICATION EXCEPTIONS
# ═══════════════════════════════════════════════════════════════

class ApplicationException(MizanException):
    """Base for application layer errors."""

    def __init__(self, message: str, *, code: str = "APP_ERROR", details: dict | None = None) -> None:
        super().__init__(message, code=code, details=details)


class CommandException(ApplicationException):
    """Raised when a command fails execution."""

    def __init__(self, message: str, command: str | None = None, *, details: dict | None = None) -> None:
        d = details or {}
        if command:
            d["command"] = command
        super().__init__(message, code="COMMAND_ERROR", details=d)


class QueryException(ApplicationException):
    """Raised when a query fails execution."""

    def __init__(self, message: str, query: str | None = None, *, details: dict | None = None) -> None:
        d = details or {}
        if query:
            d["query"] = query
        super().__init__(message, code="QUERY_ERROR", details=d)


class ServiceException(ApplicationException):
    """Raised when a service operation fails."""

    def __init__(self, message: str, service: str | None = None, *, details: dict | None = None) -> None:
        d = details or {}
        if service:
            d["service"] = service
        super().__init__(message, code="SERVICE_ERROR", details=d)


# ═══════════════════════════════════════════════════════════════
# INFRASTRUCTURE EXCEPTIONS
# ═══════════════════════════════════════════════════════════════

class InfrastructureException(MizanException):
    """Base for infrastructure/technical errors."""

    def __init__(self, message: str, *, code: str = "INFRA_ERROR", details: dict | None = None) -> None:
        super().__init__(message, code=code, details=details)


# ── Database ──────────────────────────────────────────────────

class DatabaseException(InfrastructureException):
    """Base for all database errors."""

    def __init__(self, message: str, *, code: str = "DB_ERROR", details: dict | None = None) -> None:
        super().__init__(message, code=code, details=details)


class ConnectionException(DatabaseException):
    """Raised when database connection fails."""

    def __init__(self, message: str, dsn: str | None = None, *, details: dict | None = None) -> None:
        d = details or {}
        if dsn:
            d["dsn"] = dsn
        super().__init__(message, code="DB_CONNECTION_ERROR", details=d)


class TransactionException(DatabaseException):
    """Raised when a database transaction fails."""

    def __init__(self, message: str, tx_id: str | None = None, *, details: dict | None = None) -> None:
        d = details or {}
        if tx_id:
            d["transaction_id"] = tx_id
        super().__init__(message, code="DB_TRANSACTION_ERROR", details=d)


class MigrationException(DatabaseException):
    """Raised when a database migration fails."""

    def __init__(self, message: str, revision: str | None = None, *, details: dict | None = None) -> None:
        d = details or {}
        if revision:
            d["revision"] = revision
        super().__init__(message, code="DB_MIGRATION_ERROR", details=d)


# ── Security ──────────────────────────────────────────────────

class SecurityException(InfrastructureException):
    """Base for all security errors."""

    def __init__(self, message: str, *, code: str = "SECURITY_ERROR", details: dict | None = None) -> None:
        super().__init__(message, code=code, details=details)


class AuthenticationException(SecurityException):
    """Raised when authentication fails."""

    def __init__(self, message: str, *, code: str = "AUTH_ERROR", details: dict | None = None) -> None:
        super().__init__(message, code=code, details=details)


class InvalidCredentialsException(AuthenticationException):
    """Raised when provided credentials are invalid."""

    def __init__(self, message: str = "Invalid credentials.", *, details: dict | None = None) -> None:
        super().__init__(message, code="INVALID_CREDENTIALS", details=details)


class AccountLockedException(AuthenticationException):
    """Raised when user account is locked."""

    def __init__(self, message: str = "Account is locked.", *, details: dict | None = None) -> None:
        super().__init__(message, code="ACCOUNT_LOCKED", details=details)


class AccountInactiveException(AuthenticationException):
    """Raised when user account is inactive."""

    def __init__(self, message: str = "Account is inactive.", *, details: dict | None = None) -> None:
        super().__init__(message, code="ACCOUNT_INACTIVE", details=details)


class AuthorizationException(SecurityException):
    """Raised when user lacks required permissions."""

    def __init__(self, message: str, *, code: str = "FORBIDDEN", details: dict | None = None) -> None:
        super().__init__(message, code=code, details=details)


class PermissionDeniedException(AuthorizationException):
    """Raised when a specific permission is denied."""

    def __init__(self, permission: str, *, details: dict | None = None) -> None:
        d = details or {}
        d["permission"] = permission
        super().__init__(f"Permission denied: {permission}.", code="PERMISSION_DENIED", details=d)


class PasswordPolicyException(SecurityException):
    """Raised when password does not meet policy requirements."""

    def __init__(self, message: str, violations: list[str] | None = None, *, details: dict | None = None) -> None:
        d = details or {}
        if violations:
            d["violations"] = violations
        super().__init__(message, code="PASSWORD_POLICY_ERROR", details=d)


class SessionException(SecurityException):
    """Raised when session management fails."""

    def __init__(self, message: str, *, code: str = "SESSION_ERROR", details: dict | None = None) -> None:
        super().__init__(message, code=code, details=details)


class SessionExpiredException(SessionException):
    """Raised when user session has expired."""

    def __init__(self, message: str = "Session has expired.", *, details: dict | None = None) -> None:
        super().__init__(message, code="SESSION_EXPIRED", details=details)


# ── Configuration ─────────────────────────────────────────────

class ConfigurationException(InfrastructureException):
    """Raised when configuration is invalid or missing."""

    def __init__(self, message: str, key: str | None = None, *, details: dict | None = None) -> None:
        d = details or {}
        if key:
            d["key"] = key
        super().__init__(message, code="CONFIG_ERROR", details=d)


# ── Plugin ────────────────────────────────────────────────────

class PluginException(InfrastructureException):
    """Base for all plugin errors."""

    def __init__(self, message: str, plugin: str | None = None, *, details: dict | None = None) -> None:
        d = details or {}
        if plugin:
            d["plugin"] = plugin
        super().__init__(message, code="PLUGIN_ERROR", details=d)


class PluginNotFoundException(PluginException):
    """Raised when a plugin is not found."""

    def __init__(self, plugin_id: str, *, details: dict | None = None) -> None:
        super().__init__(f"Plugin '{plugin_id}' not found.", plugin=plugin_id, code="PLUGIN_NOT_FOUND", details=details)


class PluginLoadException(PluginException):
    """Raised when plugin loading fails."""

    def __init__(self, plugin_id: str, reason: str, *, details: dict | None = None) -> None:
        super().__init__(f"Failed to load plugin '{plugin_id}': {reason}.", plugin=plugin_id, code="PLUGIN_LOAD_ERROR", details=details)


class PluginDependencyException(PluginException):
    """Raised when plugin dependencies are not satisfied."""

    def __init__(self, plugin_id: str, missing: list[str], *, details: dict | None = None) -> None:
        d = details or {}
        d["missing_dependencies"] = missing
        super().__init__(
            f"Plugin '{plugin_id}' has unsatisfied dependencies: {', '.join(missing)}.",
            plugin=plugin_id, code="PLUGIN_DEPENDENCY_ERROR", details=d,
        )


# ── Network ───────────────────────────────────────────────────

class NetworkException(InfrastructureException):
    """Raised when a network operation fails."""

    def __init__(self, message: str, *, code: str = "NETWORK_ERROR", details: dict | None = None) -> None:
        super().__init__(message, code=code, details=details)


# ═══════════════════════════════════════════════════════════════
# PRESENTATION EXCEPTIONS
# ═══════════════════════════════════════════════════════════════

class PresentationException(MizanException):
    """Base for presentation/UI layer errors."""

    def __init__(self, message: str, *, code: str = "UI_ERROR", details: dict | None = None) -> None:
        super().__init__(message, code=code, details=details)


class ViewException(PresentationException):
    """Raised when a view fails to render or load."""

    def __init__(self, message: str, view: str | None = None, *, details: dict | None = None) -> None:
        d = details or {}
        if view:
            d["view"] = view
        super().__init__(message, code="VIEW_ERROR", details=d)


class DialogException(PresentationException):
    """Raised when a dialog operation fails."""

    def __init__(self, message: str, dialog: str | None = None, *, details: dict | None = None) -> None:
        d = details or {}
        if dialog:
            d["dialog"] = dialog
        super().__init__(message, code="DIALOG_ERROR", details=d)
