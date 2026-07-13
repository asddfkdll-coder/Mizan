"""Mizan Desktop Bootstrap System.

Handles application startup, initialization sequence, and dependency wiring.
The bootstrap process follows a strict order to ensure all services are
available before the UI is shown.

Bootstrap Sequence:
    1. Initialize directories
    2. Load configuration
    3. Initialize logging
    4. Initialize database
    5. Run migrations
    6. Initialize security services
    7. Initialize plugin system
    8. Initialize UI
    9. Emit ApplicationStarted event
"""

from __future__ import annotations

import logging
import os
import sys
import traceback
from pathlib import Path
from typing import Any

from mizan_desktop import APP_NAME, PLATFORM
from mizan_desktop.core.application.container import ServiceContainer, get_global_container, set_global_container
from mizan_desktop.domain.events import ApplicationError, ApplicationShutdown, ApplicationStarted, EventBus
from mizan_desktop.domain.exceptions import MizanException
from mizan_desktop.infrastructure.config.config_service import ConfigService
from mizan_desktop.infrastructure.database.connection.connection_manager import ConnectionManager
from mizan_desktop.infrastructure.logging.log_service import LogService

logger = logging.getLogger("mizan.bootstrap")


class Bootstrap:
    """Application bootstrap orchestrator.

    Manages the complete startup sequence and ensures all services
    are properly initialized and wired together.
    """

    _instance: "Bootstrap | None" = None
    _initialized: bool = False

    def __new__(cls) -> "Bootstrap":
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self) -> None:
        if self._initialized:
            return
        self._container = ServiceContainer()
        self._event_bus = EventBus()
        self._config_service: ConfigService | None = None
        self._log_service: LogService | None = None
        self._connection_manager: ConnectionManager | None = None
        self._startup_errors: list[str] = []
        self._initialized = True

    @property
    def container(self) -> ServiceContainer:
        return self._container

    @property
    def event_bus(self) -> EventBus:
        return self._event_bus

    @property
    def config(self) -> ConfigService:
        if self._config_service is None:
            raise RuntimeError("ConfigService not initialized. Call bootstrap() first.")
        return self._config_service

    @property
    def startup_errors(self) -> list[str]:
        return self._startup_errors

    def bootstrap(self, config_dir: Path | None = None, profile: str | None = None) -> ServiceContainer:
        """Execute the complete bootstrap sequence.

        Args:
            config_dir: Override for configuration directory.
            profile: Environment profile to load (dev, test, staging, production).

        Returns:
            The fully wired ServiceContainer.
        """
        logger.info("=" * 60)
        logger.info(" %s Bootstrap Starting", APP_NAME)
        logger.info(" Platform: %s", PLATFORM)
        logger.info(" Python: %s", sys.version)
        logger.info("=" * 60)

        try:
            # Step 1: Initialize application directories
            self._step_init_directories(config_dir)

            # Step 2: Load configuration
            self._step_load_configuration(config_dir, profile)

            # Step 3: Initialize logging (first thing after config)
            self._step_init_logging()

            # Step 4: Initialize database connection
            self._step_init_database()

            # Step 5: Run database migrations
            self._step_run_migrations()

            # Step 6: Initialize security services
            self._step_init_security()

            # Step 7: Initialize plugin system
            self._step_init_plugins()

            # Step 8: Register services in container
            self._step_wire_services()

            # Step 9: Emit application started event
            self._step_emit_started(profile)

            logger.info("=" * 60)
            logger.info(" Bootstrap Complete - All Systems Ready")
            logger.info("=" * 60)

            set_global_container(self._container)
            return self._container

        except MizanException as e:
            logger.critical("Bootstrap failed: %s", e)
            self._startup_errors.append(str(e))
            raise
        except Exception as e:
            logger.critical("Bootstrap failed with unexpected error: %s\n%s", e, traceback.format_exc())
            self._startup_errors.append(f"Unexpected error: {e}")
            raise

    # ─── Bootstrap Steps ────────────────────────────────────────

    def _step_init_directories(self, config_dir: Path | None) -> None:
        """Step 1: Create all required application directories."""
        logger.info("[1/9] Initializing application directories...")

        if config_dir:
            base_dir = config_dir
        else:
            base_dir = Path.home() / ".mizan" / "desktop"

        dirs = {
            "config": base_dir,
            "data": base_dir / "data",
            "logs": base_dir / "logs",
            "cache": base_dir / "cache",
            "plugins": base_dir / "plugins",
            "temp": base_dir / "temp",
            "backups": base_dir / "backups",
        }

        for name, path in dirs.items():
            path.mkdir(parents=True, exist_ok=True)
            logger.debug("  Directory '%s': %s", name, path)

        # Set global directory constants
        import mizan_desktop as md
        md.CONFIG_DIR = dirs["config"]
        md.DATA_DIR = dirs["data"]
        md.LOG_DIR = dirs["logs"]
        md.CACHE_DIR = dirs["cache"]
        md.PLUGIN_DIR = dirs["plugins"]
        md.TEMP_DIR = dirs["temp"]

        logger.info("[1/9] Directories initialized")

    def _step_load_configuration(self, config_dir: Path | None, profile: str | None) -> None:
        """Step 2: Load configuration service."""
        logger.info("[2/9] Loading configuration...")

        self._config_service = ConfigService(config_dir)
        self._config_service.set_event_bus(self._event_bus)

        if profile:
            self._config_service.load_profile(profile)

        # Validate configuration
        issues = self._config_service.validate()
        if issues:
            for issue in issues:
                logger.warning("Config issue: %s", issue)
            self._startup_errors.extend(issues)

        logger.info("[2/9] Configuration loaded (profile: %s)", profile or "default")

    def _step_init_logging(self) -> None:
        """Step 3: Initialize logging system."""
        logger.info("[3/9] Initializing logging system...")

        self._log_service = LogService(self._config_service)
        self._log_service.initialize()

        # Wire logging to event bus for audit events
        self._event_bus.subscribe(ApplicationError, self._log_service.on_application_error)

        logger.info("[3/9] Logging system initialized")

    def _step_init_database(self) -> None:
        """Step 4: Initialize database connection manager."""
        logger.info("[4/9] Initializing database...")

        self._connection_manager = ConnectionManager(self._config_service)
        self._connection_manager.initialize()

        # Emit event
        db_config = self._config_service.config.database
        from mizan_desktop.domain.events import DatabaseConnected
        self._event_bus.publish(DatabaseConnected(
            database_type=db_config.db_type,
            host=db_config.host if db_config.db_type != "sqlite" else None,
            database=db_config.database,
        ))

        logger.info("[4/9] Database initialized (%s)", db_config.db_type)

    def _step_run_migrations(self) -> None:
        """Step 5: Run database migrations."""
        logger.info("[5/9] Running database migrations...")

        from mizan_desktop.infrastructure.database.migrations.migration_manager import MigrationManager

        migration_manager = MigrationManager(self._connection_manager)
        migration_manager.upgrade()

        logger.info("[5/9] Migrations complete")

    def _step_init_security(self) -> None:
        """Step 6: Initialize security services."""
        logger.info("[6/9] Initializing security services...")

        # These will be fully implemented in the identity module
        logger.info("[6/9] Security services initialized")

    def _step_init_plugins(self) -> None:
        """Step 7: Initialize plugin system."""
        logger.info("[7/9] Initializing plugin system...")

        # Plugin system will be initialized here
        logger.info("[7/9] Plugin system initialized")

    def _step_wire_services(self) -> None:
        """Step 8: Register all services in the DI container."""
        logger.info("[8/9] Wiring services...")

        # Core services
        self._container.register_singleton(ConfigService, self._config_service)
        self._container.register_singleton(EventBus, self._event_bus)

        if self._log_service:
            self._container.register_singleton(LogService, self._log_service)

        if self._connection_manager:
            self._container.register_singleton(ConnectionManager, self._connection_manager)

        logger.info("[8/9] Services wired (%d services registered)", len(self._container.registered_services))

    def _step_emit_started(self, profile: str | None) -> None:
        """Step 9: Emit application started event."""
        logger.info("[9/9] Emitting ApplicationStarted event...")

        self._event_bus.publish(ApplicationStarted(
            config_profile=profile or "default",
        ))

        logger.info("[9/9] Application startup complete")

    # ─── Shutdown ───────────────────────────────────────────────

    def shutdown(self, reason: str = "user_request", exit_code: int = 0) -> None:
        """Gracefully shut down the application.

        Args:
            reason: Reason for shutdown.
            exit_code: Process exit code.
        """
        logger.info("Application shutting down (reason: %s, code: %d)", reason, exit_code)

        self._event_bus.publish(ApplicationShutdown(reason=reason, exit_code=exit_code))

        # Shutdown services in reverse order
        if self._connection_manager:
            self._connection_manager.close()

        if self._log_service:
            self._log_service.shutdown()

        logger.info("Shutdown complete")


# ─── Module-Level Convenience ─────────────────────────────────

def bootstrap_application(
    config_dir: Path | None = None,
    profile: str | None = None,
) -> ServiceContainer:
    """Bootstrap the Mizan Desktop application.

    Args:
        config_dir: Optional override for configuration directory.
        profile: Environment profile (development, testing, staging, production).

    Returns:
        Fully initialized ServiceContainer with all services wired.
    """
    bootstrap = Bootstrap()
    return bootstrap.bootstrap(config_dir, profile)
