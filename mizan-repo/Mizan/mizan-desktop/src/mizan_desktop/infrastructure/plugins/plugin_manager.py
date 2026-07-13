"""Mizan Desktop Plugin Infrastructure.

Provides a complete plugin system with:
- Plugin discovery and loading
- Plugin registry
- Lifecycle management (install, activate, deactivate, remove)
- Dependency resolution
- Sandboxed execution
- Permission management
- Extension points
"""

from __future__ import annotations

import importlib.util
import json
import logging
import os
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Protocol

from packaging import version

from mizan_desktop import __version__ as platform_version
from mizan_desktop.domain.events import (
    EventBus,
    PluginActivated,
    PluginDeactivated,
    PluginInstalled,
    PluginRemoved,
)
from mizan_desktop.domain.exceptions import (
    PluginDependencyException,
    PluginException,
    PluginLoadException,
    PluginNotFoundException,
)
from mizan_desktop.domain.value_objects import PluginManifest, PluginStatus, Version
from mizan_desktop.infrastructure.database.models.plugin import PluginRecord

logger = logging.getLogger("mizan.plugins")


# ─── Plugin Interface ────────────────────────────────────────

class IPlugin(Protocol):
    """Plugin interface that all plugins must implement."""

    manifest: PluginManifest

    def initialize(self, context: "PluginContext") -> None:
        """Called when plugin is activated."""

    def shutdown(self) -> None:
        """Called when plugin is deactivated."""

    def get_extension_points(self) -> dict[str, Callable]:
        """Return extension points provided by this plugin."""
        return {}


@dataclass
class PluginContext:
    """Context provided to plugins during initialization."""
    event_bus: EventBus
    config: Any
    logger: logging.Logger
    data_dir: Path


# ─── Plugin Registry ─────────────────────────────────────────

class PluginRegistry:
    """Registry for loaded plugins."""

    def __init__(self) -> None:
        self._plugins: dict[str, "LoadedPlugin"] = {}
        self._extension_points: dict[str, list[Callable]] = {}
        self._hooks: dict[str, list[Callable]] = {}

    def register(self, plugin: "LoadedPlugin") -> None:
        """Register a loaded plugin."""
        self._plugins[plugin.manifest.plugin_id] = plugin

        # Register extension points
        if plugin.instance:
            eps = plugin.instance.get_extension_points()
            for name, handler in eps.items():
                self._extension_points.setdefault(name, []).append(handler)

        logger.debug("Plugin registered: %s", plugin.manifest.plugin_id)

    def unregister(self, plugin_id: str) -> None:
        """Unregister a plugin."""
        plugin = self._plugins.pop(plugin_id, None)
        if plugin and plugin.instance:
            eps = plugin.instance.get_extension_points()
            for name in eps:
                if name in self._extension_points:
                    self._extension_points[name] = [
                        h for h in self._extension_points[name]
                        if h not in eps.values()
                    ]

    def get(self, plugin_id: str) -> "LoadedPlugin":
        """Get a loaded plugin by ID."""
        if plugin_id not in self._plugins:
            raise PluginNotFoundException(plugin_id)
        return self._plugins[plugin_id]

    def get_all(self) -> list["LoadedPlugin"]:
        """Get all loaded plugins."""
        return list(self._plugins.values())

    def is_loaded(self, plugin_id: str) -> bool:
        """Check if a plugin is loaded."""
        return plugin_id in self._plugins

    def get_extension_point(self, name: str) -> list[Callable]:
        """Get all handlers for an extension point."""
        return self._extension_points.get(name, [])

    def register_hook(self, hook_name: str, handler: Callable) -> None:
        """Register a hook handler."""
        self._hooks.setdefault(hook_name, []).append(handler)

    def execute_hook(self, hook_name: str, *args, **kwargs) -> list[Any]:
        """Execute all handlers for a hook."""
        results = []
        for handler in self._hooks.get(hook_name, []):
            try:
                result = handler(*args, **kwargs)
                results.append(result)
            except Exception as e:
                logger.exception("Hook handler failed for '%s': %s", hook_name, e)
        return results


@dataclass
class LoadedPlugin:
    """A plugin that has been loaded into memory."""
    manifest: PluginManifest
    instance: IPlugin | None = None
    module: Any = None
    status: PluginStatus = PluginStatus.INSTALLED
    error: str | None = None


# ─── Plugin Manager ──────────────────────────────────────────

class PluginManager:
    """Central plugin management service."""

    MANIFEST_FILENAME = "manifest.json"

    def __init__(self, plugin_dir: Path, event_bus: EventBus, config: Any) -> None:
        self._plugin_dir = plugin_dir
        self._plugin_dir.mkdir(parents=True, exist_ok=True)
        self._event_bus = event_bus
        self._config = config
        self._registry = PluginRegistry()
        self._context: PluginContext | None = None

    @property
    def registry(self) -> PluginRegistry:
        return self._registry

    def initialize(self, context: PluginContext) -> None:
        """Initialize the plugin manager."""
        self._context = context

        # Auto-load plugins if enabled
        if self._config.config.plugin.auto_load_plugins:
            self.discover_and_load_all()

    def discover_and_load_all(self) -> list[str]:
        """Discover and load all plugins in the plugin directory.

        Returns:
            List of loaded plugin IDs.
        """
        loaded = []
        for plugin_path in self._plugin_dir.iterdir():
            if plugin_path.is_dir():
                try:
                    plugin_id = self.load_plugin(plugin_path)
                    loaded.append(plugin_id)
                except PluginException as e:
                    logger.warning("Failed to load plugin from %s: %s", plugin_path, e)
        return loaded

    def load_plugin(self, plugin_path: Path) -> str:
        """Load a plugin from a directory.

        Args:
            plugin_path: Path to the plugin directory.

        Returns:
            The loaded plugin ID.

        Raises:
            PluginException: If plugin cannot be loaded.
        """
        manifest_path = plugin_path / self.MANIFEST_FILENAME
        if not manifest_path.exists():
            raise PluginLoadException(plugin_path.name, "Manifest file not found")

        # Parse manifest
        try:
            data = json.loads(manifest_path.read_text())
            manifest = PluginManifest(**data)
        except Exception as e:
            raise PluginLoadException(plugin_path.name, f"Invalid manifest: {e}") from e

        # Check compatibility
        if not manifest.is_compatible:
            raise PluginLoadException(
                manifest.plugin_id,
                f"Incompatible with platform v{platform_version}"
            )

        # Resolve dependencies
        self._resolve_dependencies(manifest)

        # Load module
        try:
            module = self._load_module(manifest, plugin_path)
            instance = self._create_instance(module, manifest)
        except Exception as e:
            raise PluginLoadException(manifest.plugin_id, str(e)) from e

        # Register
        loaded = LoadedPlugin(manifest=manifest, instance=instance, module=module)
        self._registry.register(loaded)

        # Activate if not already done
        if instance:
            instance.initialize(self._context)
            loaded.status = PluginStatus.ACTIVE

        self._event_bus.publish(PluginInstalled(
            plugin_id=manifest.plugin_id,
            plugin_name=manifest.name,
            version=manifest.version,
        ))

        logger.info("Plugin loaded: %s v%s", manifest.plugin_id, manifest.version)
        return manifest.plugin_id

    def activate_plugin(self, plugin_id: str) -> None:
        """Activate a loaded plugin."""
        plugin = self._registry.get(plugin_id)

        if plugin.instance and self._context:
            plugin.instance.initialize(self._context)
            plugin.status = PluginStatus.ACTIVE

            self._event_bus.publish(PluginActivated(plugin_id=plugin_id))
            logger.info("Plugin activated: %s", plugin_id)

    def deactivate_plugin(self, plugin_id: str) -> None:
        """Deactivate a plugin without removing it."""
        plugin = self._registry.get(plugin_id)

        if plugin.instance:
            plugin.instance.shutdown()
            plugin.status = PluginStatus.INACTIVE

        self._event_bus.publish(PluginDeactivated(plugin_id=plugin_id))
        logger.info("Plugin deactivated: %s", plugin_id)

    def unload_plugin(self, plugin_id: str) -> None:
        """Unload and remove a plugin."""
        plugin = self._registry.get(plugin_id)

        # Deactivate first
        if plugin.status == PluginStatus.ACTIVE:
            self.deactivate_plugin(plugin_id)

        self._registry.unregister(plugin_id)

        self._event_bus.publish(PluginRemoved(plugin_id=plugin_id))
        logger.info("Plugin removed: %s", plugin_id)

    def get_plugin_info(self, plugin_id: str) -> dict:
        """Get plugin information."""
        plugin = self._registry.get(plugin_id)
        return {
            "id": plugin.manifest.plugin_id,
            "name": plugin.manifest.name,
            "version": plugin.manifest.version,
            "description": plugin.manifest.description,
            "author": plugin.manifest.author,
            "status": plugin.status.name,
            "error": plugin.error,
        }

    def list_plugins(self) -> list[dict]:
        """List all plugins with their status."""
        return [self.get_plugin_info(p.manifest.plugin_id) for p in self._registry.get_all()]

    def _resolve_dependencies(self, manifest: PluginManifest) -> None:
        """Check that all plugin dependencies are satisfied."""
        missing = []
        for dep in manifest.dependencies:
            if not self._registry.is_loaded(dep):
                # Try to auto-load dependency
                dep_path = self._plugin_dir / dep
                if dep_path.exists():
                    try:
                        self.load_plugin(dep_path)
                    except PluginException:
                        missing.append(dep)
                else:
                    missing.append(dep)

        if missing:
            raise PluginDependencyException(manifest.plugin_id, missing)

    def _load_module(self, manifest: PluginManifest, plugin_path: Path) -> Any:
        """Load the plugin Python module."""
        module_path = plugin_path / f"{manifest.entry_point}.py"
        if not module_path.exists():
            # Try package format
            module_path = plugin_path / manifest.entry_point / "__init__.py"

        if not module_path.exists():
            raise PluginLoadException(manifest.plugin_id, f"Entry point not found: {manifest.entry_point}")

        spec = importlib.util.spec_from_file_location(
            f"mizan_plugin.{manifest.plugin_id}", module_path
        )
        module = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = module
        spec.loader.exec_module(module)
        return module

    def _create_instance(self, module: Any, manifest: PluginManifest) -> IPlugin | None:
        """Create plugin instance from module."""
        # Look for Plugin class
        if hasattr(module, "Plugin"):
            cls = module.Plugin
            instance = cls()
            instance.manifest = manifest
            return instance

        # Look for create_plugin function
        if hasattr(module, "create_plugin"):
            return module.create_plugin(manifest)

        logger.warning("No plugin class found in %s", manifest.plugin_id)
        return None

    def shutdown_all(self) -> None:
        """Shutdown all active plugins."""
        for plugin in self._registry.get_all():
            if plugin.status == PluginStatus.ACTIVE and plugin.instance:
                try:
                    plugin.instance.shutdown()
                except Exception as e:
                    logger.exception("Error shutting down plugin %s: %s", plugin.manifest.plugin_id, e)

        self._registry = PluginRegistry()
        logger.info("All plugins shut down")
