"""Tests for domain value objects."""

from __future__ import annotations

import pytest

from mizan_desktop.domain.value_objects import (
    AuditEntry,
    DatabaseConfig,
    DatabaseType,
    EmailAddress,
    LanguageCode,
    LogLevel,
    Money,
    PasswordHash,
    Permission,
    PermissionScope,
    PluginManifest,
    PluginStatus,
    RoleType,
    SessionToken,
    ThemeMode,
    UserStatus,
    Version,
)


class TestMoney:
    def test_creation(self) -> None:
        m = Money(amount=100.50, currency="SAR")
        assert m.amount == 100.50
        assert m.currency == "SAR"

    def test_string_representation(self) -> None:
        m = Money(amount=1000.00, currency="SAR")
        assert "SAR" in str(m)

    def test_add_same_currency(self) -> None:
        m1 = Money(100, "SAR")
        m2 = Money(50, "SAR")
        result = m1.add(m2)
        assert result.amount == 150

    def test_add_different_currency_raises(self) -> None:
        m1 = Money(100, "SAR")
        m2 = Money(50, "USD")
        with pytest.raises(ValueError):
            m1.add(m2)


class TestEmailAddress:
    def test_valid_email(self) -> None:
        email = EmailAddress("test@example.com")
        assert email.value == "test@example.com"

    def test_invalid_email_raises(self) -> None:
        with pytest.raises(ValueError):
            EmailAddress("invalid-email")

    def test_domain_extraction(self) -> None:
        email = EmailAddress("user@gmail.com")
        assert email.domain() == "gmail.com"


class TestPasswordHash:
    def test_hash_creation(self) -> None:
        ph = PasswordHash.from_plain("SecurePass123!")
        assert ph.algorithm == "bcrypt"
        assert ph.verify("SecurePass123!") is True

    def test_wrong_password_fails(self) -> None:
        ph = PasswordHash.from_plain("CorrectPassword")
        assert ph.verify("WrongPassword") is False


class TestPermission:
    def test_permission_string(self) -> None:
        p = Permission("users", "read", PermissionScope.GLOBAL)
        assert str(p) == "users:read"

    def test_invalid_action_raises(self) -> None:
        with pytest.raises(ValueError):
            Permission("users", "invalid_action")

    def test_matches(self) -> None:
        p1 = Permission("users", "admin")
        p2 = Permission("users", "read")
        assert p1.matches(p2) is True  # admin matches all


class TestVersion:
    def test_version_string(self) -> None:
        v = Version(4, 0, 0)
        assert str(v) == "4.0.0"

    def test_version_comparison(self) -> None:
        v1 = Version(4, 0, 0)
        v2 = Version(4, 1, 0)
        assert v1 < v2

    def test_version_parsing(self) -> None:
        v = Version.parse("4.2.1-beta")
        assert v.major == 4
        assert v.minor == 2
        assert v.patch == 1
        assert v.prerelease == "beta"


class TestDatabaseConfig:
    def test_sqlite_connection_string(self) -> None:
        cfg = DatabaseConfig(db_type=DatabaseType.SQLITE, database="test.db")
        assert "sqlite" in cfg.connection_string()

    def test_mysql_connection_string(self) -> None:
        cfg = DatabaseConfig(
            db_type=DatabaseType.MYSQL,
            host="localhost",
            port=3306,
            database="mizan",
            username="user",
            password="pass",
        )
        conn = cfg.connection_string()
        assert "mysql" in conn
        assert "localhost" in conn


class TestSessionToken:
    def test_expired_token(self) -> None:
        import time
        token = SessionToken(token="abc", expires_at=time.time() - 1)
        assert token.is_expired is True

    def test_valid_token(self) -> None:
        import time
        token = SessionToken(token="abc", expires_at=time.time() + 3600)
        assert token.is_expired is False


class TestPluginManifest:
    def test_valid_manifest(self) -> None:
        m = PluginManifest(
            plugin_id="test_plugin",
            name="Test Plugin",
            version="1.0.0",
            min_platform_version="4.0.0",
        )
        assert m.plugin_id == "test_plugin"

    def test_invalid_plugin_id_raises(self) -> None:
        with pytest.raises(ValueError):
            PluginManifest(plugin_id="Invalid-ID!", name="Test", version="1.0")

    def test_empty_plugin_id_raises(self) -> None:
        with pytest.raises(ValueError):
            PluginManifest(plugin_id="", name="Test", version="1.0")


class TestEnumerations:
    def test_user_status_values(self) -> None:
        assert UserStatus.ACTIVE.name == "ACTIVE"
        assert UserStatus.LOCKED.name == "LOCKED"

    def test_role_type_values(self) -> None:
        assert RoleType.ADMIN.value == "admin"
        assert RoleType.USER.value == "user"

    def test_theme_mode_values(self) -> None:
        assert ThemeMode.DARK.value == "dark"

    def test_language_code_values(self) -> None:
        assert LanguageCode.ARABIC.value == "ar"

    def test_log_level_values(self) -> None:
        assert LogLevel.ERROR.value == "ERROR"

    def test_plugin_status_exists(self) -> None:
        assert PluginStatus.ACTIVE is not None


class TestAuditEntry:
    def test_creation(self) -> None:
        entry = AuditEntry(action="login", user_id="123", result="success")
        assert entry.action == "login"
