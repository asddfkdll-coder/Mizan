"""Mizan Desktop Domain Event System.

Implements an event-driven architecture for loose coupling between modules.
Uses the Observer pattern with async support.

Architecture:
    - DomainEvent: Base class for all domain events
    - EventBus: Central pub/sub hub for event distribution
    - EventHandler: Protocol for event subscribers
"""

from __future__ import annotations

import asyncio
import uuid
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Callable, Generic, TypeVar

EventT = TypeVar("EventT", bound="DomainEvent")


# ═══════════════════════════════════════════════════════════════
# DOMAIN EVENTS
# ═══════════════════════════════════════════════════════════════

@dataclass(frozen=True)
class DomainEvent:
    """Base class for all domain events.

    All domain events are immutable dataclasses with a unique ID
    and timestamp for traceability.
    """

    event_id: str = field(default_factory=lambda: str(uuid.uuid4()), kw_only=True)
    timestamp: datetime = field(default_factory=datetime.utcnow, kw_only=True)
    aggregate_id: str | None = field(default=None, kw_only=True)
    version: int = field(default=1, kw_only=True)

    def to_dict(self) -> dict[str, Any]:
        """Serialize event to dictionary for logging/persistence."""
        return {
            "event_id": self.event_id,
            "event_type": self.__class__.__name__,
            "timestamp": self.timestamp.isoformat(),
            "aggregate_id": self.aggregate_id,
            "version": self.version,
            "data": {
                k: v for k, v in self.__dict__.items()
                if k not in ("event_id", "timestamp", "aggregate_id", "version")
            },
        }


# ── Application Lifecycle Events ──────────────────────────────

@dataclass(frozen=True)
class ApplicationStarted(DomainEvent):
    """Emitted when the application bootstrap completes."""
    config_profile: str = "default"


@dataclass(frozen=True)
class ApplicationShutdown(DomainEvent):
    """Emitted when the application begins shutdown."""
    reason: str = "user_request"
    exit_code: int = 0


@dataclass(frozen=True)
class ApplicationError(DomainEvent):
    """Emitted when an unhandled error occurs."""
    error_message: str = ""
    error_code: str = "UNKNOWN"
    stack_trace: str | None = None


# ── User & Authentication Events ──────────────────────────────

@dataclass(frozen=True)
class UserAuthenticated(DomainEvent):
    """Emitted when a user successfully authenticates."""
    user_id: str = ""
    username: str = ""
    auth_method: str = "password"  # password, oauth, api_key, etc.
    ip_address: str | None = None


@dataclass(frozen=True)
class UserLoggedOut(DomainEvent):
    """Emitted when a user logs out."""
    user_id: str = ""
    session_id: str = ""


@dataclass(frozen=True)
class UserCreated(DomainEvent):
    """Emitted when a new user is created."""
    user_id: str = ""
    username: str = ""
    email: str = ""
    role: str = ""
    created_by: str = ""


@dataclass(frozen=True)
class UserUpdated(DomainEvent):
    """Emitted when user data is updated."""
    user_id: str = ""
    changed_fields: list[str] = field(default_factory=list)
    updated_by: str = ""


@dataclass(frozen=True)
class UserDeactivated(DomainEvent):
    """Emitted when a user account is deactivated."""
    user_id: str = ""
    reason: str = ""
    deactivated_by: str = ""


@dataclass(frozen=True)
class UserLocked(DomainEvent):
    """Emitted when a user account is locked."""
    user_id: str = ""
    reason: str = ""
    lock_duration_minutes: int = 0
    locked_by: str = ""


@dataclass(frozen=True)
class UserUnlocked(DomainEvent):
    """Emitted when a user account is unlocked."""
    user_id: str = ""
    unlocked_by: str = ""


@dataclass(frozen=True)
class PasswordChanged(DomainEvent):
    """Emitted when a user changes their password."""
    user_id: str = ""
    changed_by: str = ""  # May be admin


@dataclass(frozen=True)
class LoginFailed(DomainEvent):
    """Emitted when a login attempt fails."""
    username: str = ""
    reason: str = ""
    attempt_number: int = 0
    ip_address: str | None = None


# ── Role & Permission Events ──────────────────────────────────

@dataclass(frozen=True)
class RoleAssigned(DomainEvent):
    """Emitted when a role is assigned to a user."""
    user_id: str = ""
    role_id: str = ""
    assigned_by: str = ""


@dataclass(frozen=True)
class RoleRevoked(DomainEvent):
    """Emitted when a role is revoked from a user."""
    user_id: str = ""
    role_id: str = ""
    revoked_by: str = ""


@dataclass(frozen=True)
class PermissionGranted(DomainEvent):
    """Emitted when a permission is granted."""
    grantee_type: str = ""  # user or role
    grantee_id: str = ""
    permission: str = ""
    granted_by: str = ""


@dataclass(frozen=True)
class PermissionRevoked(DomainEvent):
    """Emitted when a permission is revoked."""
    grantee_type: str = ""
    grantee_id: str = ""
    permission: str = ""
    revoked_by: str = ""


# ── Plugin Events ─────────────────────────────────────────────

@dataclass(frozen=True)
class PluginInstalled(DomainEvent):
    """Emitted when a plugin is installed."""
    plugin_id: str = ""
    plugin_name: str = ""
    version: str = ""
    installed_by: str = ""


@dataclass(frozen=True)
class PluginActivated(DomainEvent):
    """Emitted when a plugin is activated."""
    plugin_id: str = ""
    activated_by: str = ""


@dataclass(frozen=True)
class PluginDeactivated(DomainEvent):
    """Emitted when a plugin is deactivated."""
    plugin_id: str = ""
    deactivated_by: str = ""


@dataclass(frozen=True)
class PluginRemoved(DomainEvent):
    """Emitted when a plugin is removed."""
    plugin_id: str = ""
    removed_by: str = ""


# ── Settings Events ───────────────────────────────────────────

@dataclass(frozen=True)
class SettingsChanged(DomainEvent):
    """Emitted when application settings are changed."""
    category: str = ""  # general, security, ai, etc.
    key: str = ""
    old_value: Any = None
    new_value: Any = None
    changed_by: str = ""


# ── Database Events ───────────────────────────────────────────

@dataclass(frozen=True)
class DatabaseConnected(DomainEvent):
    """Emitted when database connection is established."""
    database_type: str = ""  # mysql, sqlite
    host: str | None = None
    database: str = ""


@dataclass(frozen=True)
class DatabaseDisconnected(DomainEvent):
    """Emitted when database connection is closed."""
    database_type: str = ""


@dataclass(frozen=True)
class MigrationApplied(DomainEvent):
    """Emitted when a migration is applied."""
    revision: str = ""
    previous_revision: str | None = None


# ── Security Events ───────────────────────────────────────────

@dataclass(frozen=True)
class SecurityAlert(DomainEvent):
    """Emitted when a security-related event occurs."""
    alert_type: str = ""  # brute_force, privilege_escalation, etc.
    severity: str = "warning"  # info, warning, error, critical
    description: str = ""
    source: str = ""


@dataclass(frozen=True)
class AuditEventLogged(DomainEvent):
    """Emitted when an audit event is logged."""
    action: str = ""
    user_id: str = ""
    resource_type: str = ""
    resource_id: str = ""
    result: str = "success"  # success, failure


# ═══════════════════════════════════════════════════════════════
# EVENT HANDLER PROTOCOL
# ═══════════════════════════════════════════════════════════════

class EventHandler(ABC, Generic[EventT]):
    """Abstract base for all event handlers."""

    @abstractmethod
    async def handle(self, event: EventT) -> None:
        """Handle the given domain event."""

    @property
    @abstractmethod
    def event_type(self) -> type[EventT]:
        """Return the event type this handler subscribes to."""


# ═══════════════════════════════════════════════════════════════
# EVENT BUS
# ═══════════════════════════════════════════════════════════════

class EventBus:
    """Central event bus for publish/subscribe communication.

    Supports both sync and async handlers. Handlers are organized
    by event type for efficient dispatch.

    Example:
        bus = EventBus()
        bus.subscribe(UserAuthenticated, my_handler)
        bus.publish(UserAuthenticated(user_id="123"))
    """

    def __init__(self) -> None:
        self._handlers: dict[type[DomainEvent], list[Callable]] = {}
        self._middleware: list[Callable] = []

    def subscribe(
        self,
        event_type: type[EventT],
        handler: Callable[[EventT], None] | EventHandler[EventT],
    ) -> None:
        """Subscribe a handler to a specific event type."""
        if event_type not in self._handlers:
            self._handlers[event_type] = []
        self._handlers[event_type].append(handler)

    def unsubscribe(
        self,
        event_type: type[EventT],
        handler: Callable[[EventT], None] | EventHandler[EventT],
    ) -> None:
        """Unsubscribe a handler from an event type."""
        if event_type in self._handlers:
            try:
                self._handlers[event_type].remove(handler)
            except ValueError:
                pass

    def publish(self, event: DomainEvent) -> None:
        """Publish an event synchronously.

        Dispatches to all subscribed handlers. Exceptions in handlers
        are caught and logged but do not block other handlers.
        """
        event_type = type(event)
        handlers = self._handlers.get(event_type, [])

        for handler in handlers:
            try:
                if isinstance(handler, EventHandler):
                    asyncio.create_task(handler.handle(event))
                else:
                    handler(event)
            except Exception:
                import logging
                logging.getLogger("mizan.event_bus").exception(
                    "Event handler failed for %s", event_type.__name__
                )

    async def publish_async(self, event: DomainEvent) -> None:
        """Publish an event asynchronously, awaiting all handlers."""
        event_type = type(event)
        handlers = self._handlers.get(event_type, [])

        tasks = []
        for handler in handlers:
            try:
                if isinstance(handler, EventHandler):
                    tasks.append(handler.handle(event))
                else:
                    result = handler(event)
                    if asyncio.iscoroutine(result):
                        tasks.append(result)
            except Exception:
                import logging
                logging.getLogger("mizan.event_bus").exception(
                    "Event handler failed for %s", event_type.__name__
                )

        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)

    def add_middleware(self, middleware: Callable) -> None:
        """Add middleware that processes every event."""
        self._middleware.append(middleware)

    def get_subscriber_count(self, event_type: type[DomainEvent]) -> int:
        """Return the number of subscribers for an event type."""
        return len(self._handlers.get(event_type, []))

    def clear(self) -> None:
        """Remove all handlers. Useful for testing."""
        self._handlers.clear()
        self._middleware.clear()
