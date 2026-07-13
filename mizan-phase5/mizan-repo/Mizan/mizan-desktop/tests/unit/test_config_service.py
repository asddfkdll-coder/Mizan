"""Tests for the configuration service."""

from __future__ import annotations

import os

import pytest

from mizan_desktop.domain.exceptions import ConfigurationException
from mizan_desktop.infrastructure.config.config_service import ConfigService, MizanConfig


class TestConfigService:
    def test_default_configuration(self, config_service: ConfigService) -> None:
        assert config_service.config.general.app_name == "Mizan Desktop"
        assert config_service.config.security.max_login_attempts == 5

    def test_get_existing_value(self, config_service: ConfigService) -> None:
        value = config_service.get("general", "app_name")
        assert value == "Mizan Desktop"

    def test_get_with_default(self, config_service: ConfigService) -> None:
        value = config_service.get("general", "nonexistent", "default")
        assert value == "default"

    def test_set_value(self, config_service: ConfigService) -> None:
        config_service.set("general", "app_name", "Test Name")
        assert config_service.get("general", "app_name") == "Test Name"

    def test_set_unknown_category_raises(self, config_service: ConfigService) -> None:
        with pytest.raises(ConfigurationException):
            config_service.set("unknown_category", "key", "value")

    def test_runtime_override(self, config_service: ConfigService) -> None:
        config_service.set_runtime_override("general", "app_name", "Override")
        value = config_service.get("general", "app_name")
        assert value == "Override"

    def test_clear_runtime_override(self, config_service: ConfigService) -> None:
        config_service.set_runtime_override("general", "app_name", "Override")
        config_service.clear_runtime_override("general", "app_name")
        value = config_service.get("general", "app_name")
        assert value == "Mizan Desktop"

    def test_validate_returns_list(self, config_service: ConfigService) -> None:
        issues = config_service.validate()
        assert isinstance(issues, list)

    def test_load_profile(self, config_service: ConfigService) -> None:
        config_service.load_profile("development")
        assert config_service.config.general.app_name == "Mizan Desktop [DEV]"

    def test_load_unknown_profile_raises(self, config_service: ConfigService) -> None:
        with pytest.raises(ConfigurationException):
            config_service.load_profile("nonexistent")

    def test_reset_to_defaults(self, config_service: ConfigService) -> None:
        config_service.set("general", "app_name", "Changed")
        config_service.reset_to_defaults()
        assert config_service.get("general", "app_name") == "Mizan Desktop"

    def test_config_dir_property(self, config_service: ConfigService) -> None:
        assert config_service.config_dir.exists()

    def test_save_and_reload(self, config_service: ConfigService, temp_dir) -> None:
        config_service.set("general", "app_name", "Saved Name")

        # Create new config service pointing to same dir
        config_service2 = ConfigService(config_dir=temp_dir)
        assert config_service2.get("general", "app_name") == "Saved Name"

    def test_environment_override(self, temp_dir, monkeypatch) -> None:
        """Test that environment variables override config values."""
        monkeypatch.setenv("MIZAN_GENERAL_APP_NAME", "EnvOverride")

        try:
            config_service2 = ConfigService(config_dir=temp_dir)
            assert config_service2.get("general", "app_name") == "EnvOverride"
        finally:
            monkeypatch.delenv("MIZAN_GENERAL_APP_NAME", raising=False)


class TestMizanConfig:
    def test_default_creation(self) -> None:
        config = MizanConfig()
        assert config.general is not None
        assert config.database is not None
        assert config.security is not None

    def test_serialization_roundtrip(self) -> None:
        config = MizanConfig()
        config.general.app_name = "Test"

        data = config.to_dict()
        restored = MizanConfig.from_dict(data)

        assert restored.general.app_name == "Test"
