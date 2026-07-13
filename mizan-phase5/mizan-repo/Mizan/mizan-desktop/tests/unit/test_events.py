"""Tests for the domain event system."""

from __future__ import annotations

import pytest

from mizan_desktop.domain.events import (
    ApplicationError,
    ApplicationShutdown,
    ApplicationStarted,
    DatabaseConnected,
    DomainEvent,
    EventBus,
    LoginFailed,
    PermissionGranted,
    PluginInstalled,
    RoleAssigned,
    SettingsChanged,
    UserAuthenticated,
    UserCreated,
    UserLocked,
    UserLoggedOut,
)


class TestDomainEvent:
    def test_event_creation(self) -> None:
        event = DomainEvent()
        assert event.event_id is not None
        assert event.timestamp is not None
        assert event.version == 1

    def test_event_serialization(self) -> None:
        event = DomainEvent(aggregate_id="test-123")
        data = event.to_dict()
        assert data["event_type"] == "DomainEvent"
        assert data["aggregate_id"] == "test-123"


class TestSpecificEvents:
    def test_application_started(self) -> None:
        event = ApplicationStarted(config_profile="development")
        assert event.config_profile == "development"

    def test_application_shutdown(self) -> None:
        event = ApplicationShutdown(reason="update", exit_code=0)
        assert event.reason == "update"
        assert event.exit_code == 0

    def test_user_authenticated(self) -> None:
        event = UserAuthenticated(
            user_id="123", username="test", auth_method="password", ip_address="127.0.0.1"
        )
        assert event.user_id == "123"
        assert event.auth_method == "password"

    def test_user_logged_out(self) -> None:
        event = UserLoggedOut(user_id="123", session_id="abc")
        assert event.user_id == "123"

    def test_user_created(self) -> None:
        event = UserCreated(user_id="123", username="test", email="test@test.com", role="user", created_by="admin")
        assert event.role == "user"

    def test_user_locked(self) -> None:
        event = UserLocked(user_id="123", reason="brute_force", lock_duration_minutes=30, locked_by="system")
        assert event.lock_duration_minutes == 30

    def test_login_failed(self) -> None:
        event = LoginFailed(username="test", reason="bad_password", attempt_number=3)
        assert event.attempt_number == 3

    def test_settings_changed(self) -> None:
        event = SettingsChanged(category="security", key="timeout", old_value=30, new_value=60, changed_by="admin")
        assert event.old_value == 30
        assert event.new_value == 60

    def test_plugin_installed(self) -> None:
        event = PluginInstalled(plugin_id="test", plugin_name="Test Plugin", version="1.0", installed_by="admin")
        assert event.plugin_id == "test"

    def test_role_assigned(self) -> None:
        event = RoleAssigned(user_id="123", role_id="456", assigned_by="admin")
        assert event.user_id == "123"

    def test_permission_granted(self) -> None:
        event = PermissionGranted(grantee_type="role", grantee_id="456", permission="users:read", granted_by="admin")
        assert event.permission == "users:read"

    def test_database_connected(self) -> None:
        event = DatabaseConnected(database_type="sqlite", database="test.db")
        assert event.database_type == "sqlite"

    def test_application_error(self) -> None:
        event = ApplicationError(error_message="Something broke", error_code="ERR_001")
        assert event.error_code == "ERR_001"


class TestEventBus:
    def test_subscribe_and_publish(self, event_bus: EventBus) -> None:
        received = []
        def handler(event: ApplicationStarted) -> None:
            received.append(event)

        event_bus.subscribe(ApplicationStarted, handler)
        event = ApplicationStarted()
        event_bus.publish(event)

        assert len(received) == 1
        assert received[0].config_profile == "default"

    def test_multiple_subscribers(self, event_bus: EventBus) -> None:
        count = [0]
        def handler1(event) -> None:
            count[0] += 1
        def handler2(event) -> None:
            count[0] += 1

        event_bus.subscribe(ApplicationStarted, handler1)
        event_bus.subscribe(ApplicationStarted, handler2)
        event_bus.publish(ApplicationStarted())

        assert count[0] == 2

    def test_unsubscribe(self, event_bus: EventBus) -> None:
        received = []
        def handler(event) -> None:
            received.append(event)

        event_bus.subscribe(ApplicationStarted, handler)
        event_bus.unsubscribe(ApplicationStarted, handler)
        event_bus.publish(ApplicationStarted())

        assert len(received) == 0

    def test_clear(self, event_bus: EventBus) -> None:
        event_bus.subscribe(ApplicationStarted, lambda e: None)
        event_bus.clear()
        assert event_bus.get_subscriber_count(ApplicationStarted) == 0

    def test_unknown_event_no_error(self, event_bus: EventBus) -> None:
        # Publishing an event with no subscribers should not raise
        event_bus.publish(ApplicationStarted())
