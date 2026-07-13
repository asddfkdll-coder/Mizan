"""Mizan Desktop Configuration Service.

Provides centralized configuration management with:
- Multi-layer configuration (default < file < environment < runtime)
- Environment profiles (development, testing, staging, production)
- Configuration validation using Pydantic models
- Encrypted storage for sensitive values
- Configuration versioning and backup
- Hot-reload support for specific keys
"""

from __future__ import annotations

import json
import logging
import os
import secrets
import shutil
from copy import deepcopy
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Generic, TypeVar

import yaml
from cryptography.fernet import Fernet
from pydantic import BaseModel, Field, validator

from mizan_desktop.domain.events import EventBus, SettingsChanged
from mizan_desktop.domain.exceptions import ConfigurationException

logger = logging.getLogger("mizan.config")

T = TypeVar("T")

# ─── Configuration Schemas ─────────────────────────────────────


class GeneralSettings(BaseModel):
    """General application settings."""
    app_name: str = "Mizan Desktop"
    app_version: str = "4.0.0"
    company_name: str = ""
    default_language: str = "ar"
    default_theme: str = "system"
    auto_save_interval: int = 300  # seconds
    idle_timeout: int = 1800  # seconds
    confirm_exit: bool = True
    start_minimized: bool = False
    show_tray_icon: bool = True
    single_instance: bool = True


class DatabaseSettings(BaseModel):
    """Database connection settings."""
    db_type: str = "sqlite"  # sqlite, mysql, tidb
    host: str = "localhost"
    port: int = 3306
    database: str = "mizan_desktop.db"
    username: str = ""
    password: str = ""
    ssl_enabled: bool = False
    pool_size: int = 5
    max_overflow: int = 10
    connection_timeout: int = 30
    echo_queries: bool = False

    # Offline sync settings
    offline_mode_enabled: bool = True
    sync_interval_seconds: int = 300
    sync_on_startup: bool = True
    sync_server_url: str = ""
    sync_api_key: str = ""

    @validator("port")
    def validate_port(cls, v: int) -> int:
        if not 1 <= v <= 65535:
            raise ValueError("Port must be between 1 and 65535")
        return v


class SecuritySettings(BaseModel):
    """Security and authentication settings."""
    # Password policy
    min_password_length: int = 8
    require_uppercase: bool = True
    require_lowercase: bool = True
    require_digits: bool = True
    require_special_chars: bool = True
    password_expiry_days: int = 90
    prevent_password_reuse: int = 5  # number of previous passwords
    max_login_attempts: int = 5
    lockout_duration_minutes: int = 30

    # Session settings
    session_timeout_minutes: int = 60
    extend_session_on_activity: bool = True
    concurrent_session_limit: int = 3

    # Encryption
    data_encryption_enabled: bool = True
    encryption_key_path: str = ""

    # Audit
    audit_log_enabled: bool = True
    audit_retention_days: int = 365

    # MFA
    mfa_enabled: bool = False
    mfa_method: str = "totp"  # totp, email, sms


class AISettings(BaseModel):
    """AI and machine learning settings."""
    ai_provider: str = "local"  # local, openai, anthropic, google
    ai_model: str = "default"
    api_key: str = ""
    api_endpoint: str = ""
    max_tokens: int = 4096
    temperature: float = 0.7
    timeout_seconds: int = 30
    enable_screen_analysis: bool = False
    enable_auto_suggestions: bool = True
    confidence_threshold: float = 0.85


class PluginSettings(BaseModel):
    """Plugin system settings."""
    plugin_directory: str = "plugins"
    auto_load_plugins: bool = True
    allow_third_party_plugins: bool = False
    sandbox_plugins: bool = True
    plugin_api_version: str = "1.0"
    max_plugin_memory_mb: int = 512
    plugin_timeout_seconds: int = 30


class BackupSettings(BaseModel):
    """Backup and restore settings."""
    auto_backup_enabled: bool = True
    backup_interval_hours: int = 24
    backup_retention_count: int = 30
    backup_location: str = "backups"
    compress_backups: bool = True
    encrypt_backups: bool = True
    backup_password: str = ""


class LoggingSettings(BaseModel):
    """Logging and monitoring settings."""
    log_level: str = "INFO"
    log_to_file: bool = True
    log_to_console: bool = True
    log_directory: str = "logs"
    max_log_size_mb: int = 100
    max_log_files: int = 10
    log_rotation: str = "daily"  # daily, size
    enable_performance_logging: bool = True
    enable_database_logging: bool = False


class PerformanceSettings(BaseModel):
    """Performance tuning settings."""
    max_memory_usage_mb: int = 2048
    background_task_workers: int = 4
    cache_size_mb: int = 128
    lazy_load_views: bool = True
    enable_animations: bool = True
    ui_refresh_rate: int = 60


@dataclass
class MizanConfig:
    """Complete application configuration container."""
    general: GeneralSettings = field(default_factory=GeneralSettings)
    database: DatabaseSettings = field(default_factory=DatabaseSettings)
    security: SecuritySettings = field(default_factory=SecuritySettings)
    ai: AISettings = field(default_factory=AISettings)
    plugin: PluginSettings = field(default_factory=PluginSettings)
    backup: BackupSettings = field(default_factory=BackupSettings)
    logging: LoggingSettings = field(default_factory=LoggingSettings)
    performance: PerformanceSettings = field(default_factory=PerformanceSettings)

    def to_dict(self) -> dict[str, Any]:
        return {
            "general": self.general.model_dump(),
            "database": self.database.model_dump(),
            "security": self.security.model_dump(),
            "ai": self.ai.model_dump(),
            "plugin": self.plugin.model_dump(),
            "backup": self.backup.model_dump(),
            "logging": self.logging.model_dump(),
            "performance": self.performance.model_dump(),
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "MizanConfig":
        return cls(
            general=GeneralSettings(**data.get("general", {})),
            database=DatabaseSettings(**data.get("database", {})),
            security=SecuritySettings(**data.get("security", {})),
            ai=AISettings(**data.get("ai", {})),
            plugin=PluginSettings(**data.get("plugin", {})),
            backup=BackupSettings(**data.get("backup", {})),
            logging=LoggingSettings(**data.get("logging", {})),
            performance=PerformanceSettings(**data.get("performance", {})),
        )


# ═══════════════════════════════════════════════════════════════
# CONFIGURATION SERVICE
# ═══════════════════════════════════════════════════════════════


class ConfigService:
    """Central configuration management service.

    Manages application configuration with multi-layer loading,
    validation, encryption, and hot-reload capabilities.

    Configuration layers (highest priority first):
        1. Runtime overrides (set dynamically)
        2. Environment variables (MIZAN_*)
        3. User config file (config.yaml)
        4. Default configuration
    """

    CONFIG_FILENAME = "config.yaml"
    CONFIG_BACKUP_DIR = "config_backups"
    ENCRYPTION_KEY_FILE = ".config_key"

    def __init__(self, config_dir: Path | None = None) -> None:
        self._config_dir = config_dir or Path.home() / ".mizan" / "desktop"
        self._config_dir.mkdir(parents=True, exist_ok=True)

        self._config_file = self._config_dir / self.CONFIG_FILENAME
        self._backup_dir = self._config_dir / self.CONFIG_BACKUP_DIR
        self._backup_dir.mkdir(exist_ok=True)

        self._config = MizanConfig()
        self._runtime_overrides: dict[str, Any] = {}
        self._event_bus: EventBus | None = None

        # Encryption for sensitive values
        self._encryption_key = self._load_or_create_encryption_key()
        self._cipher = Fernet(self._encryption_key)

        # Initialize
        self._load_configuration()

    @property
    def config(self) -> MizanConfig:
        """Get the current configuration."""
        return self._config

    @property
    def config_dir(self) -> Path:
        return self._config_dir

    def set_event_bus(self, event_bus: EventBus) -> None:
        """Set the event bus for configuration change notifications."""
        self._event_bus = event_bus

    # ── Configuration Loading ──────────────────────────────────

    def _load_configuration(self) -> None:
        """Load configuration from all layers."""
        # 1. Start with defaults
        self._config = MizanConfig()

        # 2. Override from config file
        if self._config_file.exists():
            self._load_from_file()

        # 3. Override from environment variables
        self._load_from_environment()

        logger.info("Configuration loaded from %d layers", self._config_file.exists() and 3 or 2)

    def _load_from_file(self) -> None:
        """Load configuration from YAML file."""
        try:
            content = self._config_file.read_text(encoding="utf-8")
            data = yaml.safe_load(content) or {}

            if data:
                self._config = MizanConfig.from_dict(data)
                logger.debug("Loaded configuration from %s", self._config_file)
        except Exception as e:
            logger.error("Failed to load config file: %s", e)
            raise ConfigurationException(
                f"Failed to load configuration: {e}",
                key=str(self._config_file),
            ) from e

    def _load_from_environment(self) -> None:
        """Override configuration from MIZAN_* environment variables."""
        prefix = "MIZAN_"
        env_config: dict[str, Any] = {}

        for key, value in os.environ.items():
            if key.startswith(prefix):
                # Convert MIZAN_DATABASE_HOST to database.host
                rest = key[len(prefix):].lower()
                # Split only on first underscore: category_keyname
                if "_" in rest:
                    category, key_name = rest.split("_", 1)
                    path = [category, key_name]
                else:
                    path = [rest]
                self._set_nested_value(env_config, path, self._convert_value(value))

        if env_config:
            self._merge_config(env_config)
            logger.debug("Applied %d environment variable overrides", len(env_config))

    def _convert_value(self, value: str) -> Any:
        """Convert string environment variable to appropriate type."""
        lower = value.lower()
        if lower in ("true", "yes", "1"):
            return True
        if lower in ("false", "no", "0"):
            return False
        try:
            return int(value)
        except ValueError:
            pass
        try:
            return float(value)
        except ValueError:
            pass
        return value

    def _set_nested_value(self, config: dict, path: list[str], value: Any) -> None:
        """Set a nested dictionary value from a path list."""
        current = config
        for part in path[:-1]:
            current = current.setdefault(part, {})
        current[path[-1]] = value

    def _merge_config(self, overrides: dict[str, Any]) -> None:
        """Merge configuration overrides into current config."""
        config_dict = self._config.to_dict()

        def merge(base: dict, override: dict) -> None:
            for key, value in override.items():
                if isinstance(value, dict) and key in base and isinstance(base[key], dict):
                    merge(base[key], value)
                else:
                    base[key] = value

        merge(config_dict, overrides)
        self._config = MizanConfig.from_dict(config_dict)

    # ── Configuration Saving ───────────────────────────────────

    def save(self) -> None:
        """Save current configuration to file."""
        try:
            # Create backup before saving
            if self._config_file.exists():
                self._create_backup()

            data = self._config.to_dict()
            content = yaml.dump(data, default_flow_style=False, allow_unicode=True, sort_keys=False)
            self._config_file.write_text(content, encoding="utf-8")
            logger.info("Configuration saved to %s", self._config_file)
        except Exception as e:
            logger.error("Failed to save configuration: %s", e)
            raise ConfigurationException(f"Failed to save configuration: {e}") from e

    def _create_backup(self) -> None:
        """Create a timestamped backup of the current config file."""
        from datetime import datetime
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        backup_file = self._backup_dir / f"config_{timestamp}.yaml"
        shutil.copy2(self._config_file, backup_file)

        # Clean old backups (keep last 10)
        backups = sorted(self._backup_dir.glob("config_*.yaml"))
        for old in backups[:-10]:
            old.unlink()

    # ── Configuration Access ───────────────────────────────────

    def get(self, category: str, key: str, default: T | None = None) -> T | Any:
        """Get a configuration value by category and key."""
        # Check runtime overrides first
        override_key = f"{category}.{key}"
        if override_key in self._runtime_overrides:
            return self._runtime_overrides[override_key]

        # Get from config object
        section = getattr(self._config, category, None)
        if section:
            value = getattr(section, key, None)
            if value is not None:
                return value

        return default

    def set(self, category: str, key: str, value: Any, persist: bool = True) -> None:
        """Set a configuration value.

        Args:
            category: Configuration category (e.g., 'general', 'security').
            key: Configuration key name.
            value: New value.
            persist: If True, save to config file immediately.
        """
        old_value = self.get(category, key)

        section = getattr(self._config, category, None)
        if section is None:
            raise ConfigurationException(f"Unknown configuration category: {category}")

        if not hasattr(section, key):
            raise ConfigurationException(f"Unknown configuration key: {category}.{key}")

        setattr(section, key, value)

        if persist:
            self.save()

        # Emit event
        if self._event_bus:
            self._event_bus.publish(SettingsChanged(
                category=category, key=key,
                old_value=old_value, new_value=value,
            ))

        logger.debug("Configuration changed: %s.%s = %s", category, key, value)

    def set_runtime_override(self, category: str, key: str, value: Any) -> None:
        """Set a runtime-only configuration override (not persisted)."""
        self._runtime_overrides[f"{category}.{key}"] = value
        logger.debug("Runtime override: %s.%s = %s", category, key, value)

    def clear_runtime_override(self, category: str, key: str) -> None:
        """Clear a runtime override."""
        self._runtime_overrides.pop(f"{category}.{key}", None)

    # ── Encryption ──────────────────────────────────────────────

    def _load_or_create_encryption_key(self) -> bytes:
        """Load or create the encryption key for sensitive config values."""
        key_file = self._config_dir / self.ENCRYPTION_KEY_FILE
        if key_file.exists():
            return key_file.read_bytes()

        key = Fernet.generate_key()
        key_file.write_bytes(key)
        # Set restrictive permissions (Windows-compatible)
        try:
            os.chmod(key_file, 0o600)
        except OSError:
            pass
        return key

    def encrypt_value(self, value: str) -> str:
        """Encrypt a sensitive configuration value."""
        return self._cipher.encrypt(value.encode()).decode()

    def decrypt_value(self, encrypted: str) -> str:
        """Decrypt a sensitive configuration value."""
        return self._cipher.decrypt(encrypted.encode()).decode()

    # ── Backup & Restore ───────────────────────────────────────

    def list_backups(self) -> list[Path]:
        """List available configuration backups."""
        return sorted(self._backup_dir.glob("config_*.yaml"), reverse=True)

    def restore_backup(self, backup_file: Path) -> None:
        """Restore configuration from a backup file."""
        if not backup_file.exists():
            raise ConfigurationException(f"Backup file not found: {backup_file}")

        shutil.copy2(backup_file, self._config_file)
        self._load_configuration()
        logger.info("Configuration restored from %s", backup_file)

    def reset_to_defaults(self) -> None:
        """Reset all configuration to default values."""
        self._config = MizanConfig()
        self._runtime_overrides.clear()
        self.save()
        logger.info("Configuration reset to defaults")

    # ── Validation ─────────────────────────────────────────────

    def validate(self) -> list[str]:
        """Validate the current configuration and return list of issues."""
        issues: list[str] = []

        # Validate database settings
        db = self._config.database
        if db.db_type in ("mysql", "tidb") and not db.host:
            issues.append("Database host is required for MySQL/TiDB")

        # Validate security settings
        sec = self._config.security
        if sec.min_password_length < 4:
            issues.append("Minimum password length must be at least 4")
        if sec.max_login_attempts < 1:
            issues.append("Max login attempts must be at least 1")

        # Validate AI settings
        ai = self._config.ai
        if ai.ai_provider != "local" and not ai.api_key:
            issues.append(f"API key is required for {ai.ai_provider} provider")

        # Validate paths
        for path_setting in [db.database, self._config.plugin.plugin_directory]:
            if "/" in path_setting or "\\" in path_setting:
                parent = Path(path_setting).parent
                if not parent.exists():
                    try:
                        parent.mkdir(parents=True, exist_ok=True)
                    except OSError:
                        issues.append(f"Cannot create directory: {parent}")

        return issues

    # ── Environment Profiles ───────────────────────────────────

    def load_profile(self, profile: str) -> None:
        """Load a predefined environment profile.

        Args:
            profile: Profile name (development, testing, staging, production).
        """
        profiles = {
            "development": self._dev_profile(),
            "testing": self._test_profile(),
            "staging": self._staging_profile(),
            "production": self._production_profile(),
        }

        if profile not in profiles:
            raise ConfigurationException(f"Unknown profile: {profile}")

        self._config = MizanConfig.from_dict(profiles[profile])
        logger.info("Loaded '%s' configuration profile", profile)

    def _dev_profile(self) -> dict:
        return {
            "general": {"app_name": "Mizan Desktop [DEV]", "confirm_exit": False},
            "database": {"echo_queries": True, "db_type": "sqlite", "database": "mizan_dev.db"},
            "logging": {"log_level": "DEBUG", "enable_database_logging": True},
            "security": {"max_login_attempts": 100, "session_timeout_minutes": 480},
        }

    def _test_profile(self) -> dict:
        return {
            "general": {"app_name": "Mizan Desktop [TEST]", "confirm_exit": False},
            "database": {"echo_queries": False, "db_type": "sqlite", "database": ":memory:"},
            "logging": {"log_level": "ERROR"},
            "security": {"max_login_attempts": 1000, "session_timeout_minutes": 1},
        }

    def _staging_profile(self) -> dict:
        return {
            "database": {"db_type": "mysql", "ssl_enabled": True},
            "logging": {"log_level": "INFO"},
            "security": {"mfa_enabled": True},
        }

    def _production_profile(self) -> dict:
        return {
            "database": {"db_type": "tidb", "ssl_enabled": True, "pool_size": 20},
            "logging": {"log_level": "WARNING"},
            "security": {
                "mfa_enabled": True, "audit_log_enabled": True,
                "data_encryption_enabled": True,
            },
            "performance": {"max_memory_usage_mb": 4096},
        }
