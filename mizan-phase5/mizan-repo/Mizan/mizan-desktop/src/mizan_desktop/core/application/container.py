"""Mizan Desktop Dependency Injection Container.

Implements the Service Locator pattern for clean dependency management.
All services are registered as factories or singletons and resolved lazily.

Usage:
    container = ServiceContainer()
    container.register_singleton(ConfigService, ConfigService())
    container.register_factory(DatabaseService, lambda c: DatabaseService(c.resolve(ConfigService)))

    db = container.resolve(DatabaseService)
"""

from __future__ import annotations

import logging
import threading
from enum import Enum
from typing import Any, Callable, Generic, TypeVar

logger = logging.getLogger("mizan.di")

T = TypeVar("T")


class ServiceNotRegisteredError(Exception):
    """Raised when attempting to resolve an unregistered service."""


class CircularDependencyError(Exception):
    """Raised when a circular dependency is detected."""


class ServiceLifetime(Enum):
    """Service registration lifetime."""
    SINGLETON = "singleton"  # One instance for the app lifetime
    SCOPED = "scoped"        # One instance per scope (request/operation)
    TRANSIENT = "transient"  # New instance per resolution


class ServiceRegistration(Generic[T]):
    """Registration entry for a service in the container."""

    def __init__(
        self,
        interface: type[T],
        factory: Callable[["ServiceContainer"], T] | None = None,
        instance: T | None = None,
        lifetime: ServiceLifetime = ServiceLifetime.TRANSIENT,
    ) -> None:
        self.interface = interface
        self.factory = factory
        self.instance = instance
        self.lifetime = lifetime
        self._lock = threading.RLock()


class ServiceContainer:
    """Central dependency injection container.

    Thread-safe service registration and resolution.
    Supports singleton, scoped, and transient lifetimes.
    """

    def __init__(self) -> None:
        self._registrations: dict[type, ServiceRegistration] = {}
        self._singletons: dict[type, Any] = {}
        self._singleton_lock = threading.RLock()
        self._resolution_stack: set[type] = set()
        self._scopes: dict[str, dict[type, Any]] = {}

    def register_singleton(self, interface: type[T], instance: T) -> ServiceContainer:
        """Register a pre-created singleton instance."""
        self._registrations[interface] = ServiceRegistration(
            interface=interface,
            instance=instance,
            lifetime=ServiceLifetime.SINGLETON,
        )
        logger.debug("Registered singleton: %s", interface.__name__)
        return self

    def register_factory(
        self,
        interface: type[T],
        factory: Callable[["ServiceContainer"], T],
        lifetime: ServiceLifetime = ServiceLifetime.TRANSIENT,
    ) -> ServiceContainer:
        """Register a factory function for creating service instances."""
        self._registrations[interface] = ServiceRegistration(
            interface=interface,
            factory=factory,
            lifetime=lifetime,
        )
        logger.debug("Registered factory: %s (%s)", interface.__name__, lifetime.value)
        return self

    def register_instance(self, interface: type[T], instance: T) -> ServiceContainer:
        """Alias for register_singleton."""
        return self.register_singleton(interface, instance)

    def resolve(self, interface: type[T]) -> T:
        """Resolve a service by its interface type.

        Args:
            interface: The service interface to resolve.

        Returns:
            The resolved service instance.

        Raises:
            ServiceNotRegisteredError: If service is not registered.
            CircularDependencyError: If a circular dependency is detected.
        """
        if interface in self._resolution_stack:
            raise CircularDependencyError(
                f"Circular dependency detected for {interface.__name__}"
            )

        registration = self._registrations.get(interface)
        if not registration:
            raise ServiceNotRegisteredError(
                f"Service '{interface.__name__}' is not registered in the container."
            )

        # Return existing singleton
        if registration.lifetime == ServiceLifetime.SINGLETON:
            if registration.instance is not None:
                return registration.instance
            with self._singleton_lock:
                if interface not in self._singletons:
                    self._resolution_stack.add(interface)
                    try:
                        if registration.factory:
                            self._singletons[interface] = registration.factory(self)
                        elif registration.instance:
                            self._singletons[interface] = registration.instance
                    finally:
                        self._resolution_stack.discard(interface)
                return self._singletons[interface]

        # Transient or Scoped: create new instance
        self._resolution_stack.add(interface)
        try:
            if registration.factory:
                return registration.factory(self)
            if registration.instance:
                return registration.instance
            raise ServiceNotRegisteredError(
                f"Service '{interface.__name__}' has no factory or instance."
            )
        finally:
            self._resolution_stack.discard(interface)

    def resolve_optional(self, interface: type[T]) -> T | None:
        """Resolve a service, returning None if not registered."""
        try:
            return self.resolve(interface)
        except ServiceNotRegisteredError:
            return None

    def is_registered(self, interface: type) -> bool:
        """Check if a service is registered."""
        return interface in self._registrations

    def unregister(self, interface: type) -> None:
        """Unregister a service."""
        self._registrations.pop(interface, None)
        self._singletons.pop(interface, None)

    def clear(self) -> None:
        """Clear all registrations."""
        self._registrations.clear()
        self._singletons.clear()
        self._resolution_stack.clear()
        self._scopes.clear()

    def create_scope(self, scope_id: str) -> "ScopedContainer":
        """Create a new scoped container for request-level services."""
        return ScopedContainer(self, scope_id)

    @property
    def registered_services(self) -> list[str]:
        """Return list of registered service names."""
        return [reg.interface.__name__ for reg in self._registrations.values()]


class ScopedContainer:
    """A scoped container for managing request-scoped services.

    All scoped services are disposed when the scope exits.
    """

    def __init__(self, parent: ServiceContainer, scope_id: str) -> None:
        self._parent = parent
        self._scope_id = scope_id
        self._scoped_instances: dict[type, Any] = {}
        self._lock = threading.RLock()

    def resolve(self, interface: type[T]) -> T:
        """Resolve a service, preferring scoped instances."""
        registration = self._parent._registrations.get(interface)
        if not registration:
            return self._parent.resolve(interface)

        if registration.lifetime == ServiceLifetime.SCOPED:
            with self._lock:
                if interface not in self._scoped_instances:
                    if registration.factory:
                        self._scoped_instances[interface] = registration.factory(self._parent)
                    else:
                        self._scoped_instances[interface] = registration.instance
                return self._scoped_instances[interface]

        return self._parent.resolve(interface)

    def dispose(self) -> None:
        """Dispose all scoped instances."""
        for instance in self._scoped_instances.values():
            if hasattr(instance, "dispose"):
                try:
                    instance.dispose()
                except Exception:
                    logger.exception("Error disposing scoped service")
        self._scoped_instances.clear()

    def __enter__(self) -> "ScopedContainer":
        return self

    def __exit__(self, *args: Any) -> None:
        self.dispose()


# ─── Global Container Instance ─────────────────────────────────

# Global container for the application. Use this for cross-cutting services.
_global_container: ServiceContainer | None = None


def get_global_container() -> ServiceContainer:
    """Get the global service container.

    Creates a new container if one doesn't exist.
    """
    global _global_container
    if _global_container is None:
        _global_container = ServiceContainer()
    return _global_container


def set_global_container(container: ServiceContainer) -> None:
    """Set the global service container."""
    global _global_container
    _global_container = container


def reset_global_container() -> None:
    """Reset the global container. Useful for testing."""
    global _global_container
    _global_container = None


# Convenience functions
def resolve(interface: type[T]) -> T:
    """Resolve a service from the global container."""
    return get_global_container().resolve(interface)


def register_singleton(interface: type[T], instance: T) -> None:
    """Register a singleton in the global container."""
    get_global_container().register_singleton(interface, instance)


def register_factory(
    interface: type[T],
    factory: Callable[[ServiceContainer], T],
    lifetime: ServiceLifetime = ServiceLifetime.TRANSIENT,
) -> None:
    """Register a factory in the global container."""
    get_global_container().register_factory(interface, factory, lifetime)
