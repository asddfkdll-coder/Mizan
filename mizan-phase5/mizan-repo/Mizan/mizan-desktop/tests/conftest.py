"""Pytest configuration and shared fixtures."""

from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest

from mizan_desktop.core.application.container import ServiceContainer
from mizan_desktop.domain.events import EventBus


@pytest.fixture
def temp_dir():
    """Create a temporary directory for test data."""
    with tempfile.TemporaryDirectory() as tmp:
        yield Path(tmp)


@pytest.fixture
def event_bus():
    """Create a fresh event bus for testing."""
    return EventBus()


@pytest.fixture
def container():
    """Create a fresh DI container for testing."""
    return ServiceContainer()


@pytest.fixture(autouse=True)
def reset_container():
    """Reset global container before each test."""
    from mizan_desktop.core.application.container import reset_global_container
    reset_global_container()
    yield


@pytest.fixture
def config_service(temp_dir):
    """Create a configuration service with temp directory."""
    from mizan_desktop.infrastructure.config.config_service import ConfigService
    return ConfigService(config_dir=temp_dir)
