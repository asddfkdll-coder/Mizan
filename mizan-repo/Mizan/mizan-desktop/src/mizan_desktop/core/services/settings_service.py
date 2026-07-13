"""Mizan Desktop Settings Service.

Manages application settings with database persistence,
default values, and change notifications.
"""

from __future__ import annotations

import json
import logging
from typing import Any

from mizan_desktop.domain.events import EventBus, SettingsChanged
from mizan_desktop.domain.exceptions import ConfigurationException
from mizan_desktop.infrastructure.config.config_service import ConfigService
from mizan_desktop.infrastructure.database.models.settings import AppSetting
from mizan_desktop.infrastructure.database.repositories.base import UnitOfWork

logger = logging.getLogger("mizan.settings")


class SettingsService:
    """Application settings management service.

    Provides a unified interface for accessing and modifying
    application settings with both file and database storage.
    """

    # Default settings with descriptions
    DEFAULTS = {
        "general": {
            "app_name": ("Mizan Desktop", "string", "Application display name"),
            "default_language": ("ar", "string", "Default UI language"),
            "default_theme": ("system", "string", "UI theme mode"),
            "confirm_exit": (True, "bool", "Show confirmation on exit"),
            "auto_save_interval": (300, "int", "Auto-save interval in seconds"),
        },
        "security": {
            "session_timeout": (60, "int", "Session timeout in minutes"),
            "lock_screen_timeout": (5, "int", "Auto-lock screen after minutes"),
            "require_password_on_resume": (True, "bool", "Require password after lock"),
        },
        "database": {
            "backup_before_migration": (True, "bool", "Auto-backup before migrations"),
            "query_timeout": (30, "int", "Database query timeout"),
        },
        "plugin": {
            "auto_update": (False, "bool", "Auto-update plugins"),
            "verify_signatures": (True, "bool", "Verify plugin signatures"),
        },
        "logging": {
            "retention_days": (30, "int", "Log retention period"),
            "include_sql": (False, "bool", "Include SQL in logs"),
        },
    }

    def __init__(self, config_service: ConfigService, event_bus: EventBus) -> None:
        self._config = config_service
        self._event_bus = event_bus

    def get(self, uow: UnitOfWork, category: str, key: str, default: Any = None) -> Any:
        """Get a setting value from database or config file."""
        # Try database first
        db_value = self._get_from_db(uow, category, key)
        if db_value is not None:
            return db_value

        # Fall back to config service
        return self._config.get(category, key, default)

    def set(self, uow: UnitOfWork, category: str, key: str, value: Any, *, changed_by: str = "") -> None:
        """Set a setting value in database and config."""
        old_value = self.get(uow, category, key)

        # Update database
        self._set_in_db(uow, category, key, value)

        # Update config service
        self._config.set(category, key, value, persist=True)

        # Emit event
        self._event_bus.publish(SettingsChanged(
            category=category, key=key,
            old_value=old_value, new_value=value,
            changed_by=changed_by,
        ))

        logger.debug("Setting changed: %s.%s = %s", category, key, value)

    def get_category(self, uow: UnitOfWork, category: str) -> dict[str, Any]:
        """Get all settings in a category."""
        result = {}
        defaults = self.DEFAULTS.get(category, {})

        for key in defaults:
            result[key] = self.get(uow, category, key)

        # Also get from DB that may not be in defaults
        db_settings = uow.session.query(AppSetting).filter_by(category=category).all()
        for s in db_settings:
            if s.key not in result:
                result[s.key] = s.get_typed_value()

        return result

    def reset_to_defaults(self, uow: UnitOfWork, category: str | None = None) -> None:
        """Reset settings to defaults."""
        categories = [category] if category else list(self.DEFAULTS.keys())

        for cat in categories:
            defaults = self.DEFAULTS.get(cat, {})
            for key, (value, _, _) in defaults.items():
                self._set_in_db(uow, cat, key, value)
                self._config.set(cat, key, value, persist=False)

        self._config.save()
        logger.info("Settings reset to defaults for categories: %s", categories)

    def initialize_defaults(self, uow: UnitOfWork) -> None:
        """Initialize default settings in database if not present."""
        for category, settings in self.DEFAULTS.items():
            for key, (value, value_type, description) in settings.items():
                existing = uow.session.query(AppSetting).filter_by(
                    category=category, key=key
                ).first()

                if existing is None:
                    setting = AppSetting(
                        category=category,
                        key=key,
                        value_type=value_type,
                        description=description,
                        is_system=True,
                    )
                    setting.set_typed_value(value)
                    uow.session.add(setting)

        logger.info("Default settings initialized")

    def export_settings(self, uow: UnitOfWork) -> dict:
        """Export all settings to dictionary."""
        result = {}
        for category in self.DEFAULTS:
            result[category] = self.get_category(uow, category)
        return result

    def import_settings(self, uow: UnitOfWork, data: dict, *, changed_by: str = "") -> None:
        """Import settings from dictionary."""
        for category, settings in data.items():
            for key, value in settings.items():
                self.set(uow, category, key, value, changed_by=changed_by)

    def _get_from_db(self, uow: UnitOfWork, category: str, key: str) -> Any | None:
        """Get setting from database."""
        setting = uow.session.query(AppSetting).filter_by(
            category=category, key=key, deleted_at=None
        ).first()

        if setting:
            return setting.get_typed_value()
        return None

    def _set_in_db(self, uow: UnitOfWork, category: str, key: str, value: Any) -> None:
        """Set setting in database."""
        setting = uow.session.query(AppSetting).filter_by(
            category=category, key=key
        ).first()

        if setting:
            setting.set_typed_value(value)
        else:
            setting = AppSetting(category=category, key=key)
            setting.set_typed_value(value)
            uow.session.add(setting)
