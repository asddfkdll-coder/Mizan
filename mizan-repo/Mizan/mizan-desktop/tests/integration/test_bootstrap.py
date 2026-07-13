"""Integration tests for the bootstrap process."""

from __future__ import annotations

import pytest

from mizan_desktop.core.application.container import ServiceContainer
from mizan_desktop.core.bootstrap.bootstrap import Bootstrap, bootstrap_application


class TestBootstrap:
    def test_bootstrap_creates_container(self, temp_dir) -> None:
        """Test that bootstrap creates a valid container."""
        container = bootstrap_application(config_dir=temp_dir, profile="testing")
        assert container is not None
        assert isinstance(container, ServiceContainer)

    def test_bootstrap_registers_core_services(self, temp_dir) -> None:
        """Test that bootstrap registers essential services."""
        container = bootstrap_application(config_dir=temp_dir, profile="testing")

        from mizan_desktop.infrastructure.config.config_service import ConfigService
        assert container.is_registered(ConfigService)

    def test_bootstrap_with_dev_profile(self, temp_dir) -> None:
        """Test bootstrap with development profile."""
        container = bootstrap_application(config_dir=temp_dir, profile="development")
        assert container is not None

    def test_bootstrap_singleton(self, temp_dir) -> None:
        """Test that bootstrap is a singleton."""
        b1 = Bootstrap()
        b2 = Bootstrap()
        assert b1 is b2

    def test_bootstrap_shutdown(self, temp_dir) -> None:
        """Test graceful shutdown."""
        container = bootstrap_application(config_dir=temp_dir, profile="testing")
        bootstrap = Bootstrap()
        # Should not raise
        bootstrap.shutdown(reason="test", exit_code=0)

    def test_bootstrap_startup_errors_collected(self, temp_dir) -> None:
        """Test that startup errors are collected."""
        container = bootstrap_application(config_dir=temp_dir, profile="testing")
        bootstrap = Bootstrap()
        # With testing profile, there should be no startup errors
        assert len(bootstrap.startup_errors) == 0
