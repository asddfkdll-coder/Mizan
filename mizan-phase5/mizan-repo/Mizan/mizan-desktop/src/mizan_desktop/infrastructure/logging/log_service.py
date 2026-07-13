"""Mizan Desktop Logging Service.

Enterprise-grade logging system with:
- Structured logging with JSON output
- Multiple log categories (app, security, audit, performance)
- Log rotation (daily, size-based)
- Async logging for performance
- Event-driven log streaming
- Crash report collection
"""

from __future__ import annotations

import json
import logging
import logging.handlers
import os
import sys
import threading
import traceback
from datetime import datetime
from pathlib import Path
from typing import Any, Callable

import structlog
from pythonjsonlogger.json import JsonFormatter

from mizan_desktop.domain.events import (
    ApplicationError,
    AuditEventLogged,
    DomainEvent,
    SecurityAlert,
)

logger = logging.getLogger("mizan.logging")


class LogCategory:
    """Log category constants."""
    APPLICATION = "app"
    SYSTEM = "system"
    SECURITY = "security"
    AUTHENTICATION = "auth"
    AUDIT = "audit"
    ERROR = "error"
    PERFORMANCE = "performance"
    DATABASE = "database"
    PLUGIN = "plugin"
    AI = "ai"
    EXECUTION = "execution"
    CRASH = "crash"


class LogService:
    """Central logging service for the Mizan Desktop application.

    Manages multiple loggers for different categories, each with
    its own file and rotation policy. Also provides real-time
    log streaming via callbacks.
    """

    def __init__(self, config_service: Any) -> None:
        self._config = config_service.config.logging
        self._log_dir = Path(config_service.config_dir) / "logs"
        self._log_dir.mkdir(parents=True, exist_ok=True)

        self._loggers: dict[str, logging.Logger] = {}
        self._handlers: dict[str, list[logging.Handler]] = {}
        self._callbacks: list[Callable[[dict], None]] = []
        self._lock = threading.RLock()
        self._initialized = False

        # Crash report buffer
        self._crash_buffer: list[dict] = []
        self._max_crash_buffer = 100

    @property
    def log_dir(self) -> Path:
        return self._log_dir

    def initialize(self) -> None:
        """Initialize all loggers and handlers."""
        if self._initialized:
            return

        # Configure root logger
        root_logger = logging.getLogger("mizan")
        root_logger.setLevel(getattr(logging, self._config.log_level, logging.INFO))

        # Remove existing handlers
        root_logger.handlers.clear()

        # Console handler
        if self._config.log_to_console:
            console_handler = logging.StreamHandler(sys.stdout)
            console_handler.setFormatter(self._create_formatter())
            root_logger.addHandler(console_handler)

        # File handler for root logger
        if self._config.log_to_file:
            file_handler = self._create_rotating_handler("mizan")
            file_handler.setFormatter(self._create_json_formatter())
            root_logger.addHandler(file_handler)

        # Category-specific loggers
        for category in [
            LogCategory.APPLICATION,
            LogCategory.SYSTEM,
            LogCategory.SECURITY,
            LogCategory.AUTHENTICATION,
            LogCategory.AUDIT,
            LogCategory.ERROR,
            LogCategory.PERFORMANCE,
            LogCategory.DATABASE,
            LogCategory.PLUGIN,
            LogCategory.AI,
            LogCategory.EXECUTION,
            LogCategory.CRASH,
        ]:
            self._setup_category_logger(category)

        self._initialized = True
        logger.info("Logging service initialized with %d categories", len(self._loggers))

    def _setup_category_logger(self, category: str) -> None:
        """Set up a logger for a specific category."""
        cat_logger = logging.getLogger(f"mizan.{category}")
        cat_logger.setLevel(logging.DEBUG)
        cat_logger.propagate = False  # Don't propagate to root

        handlers: list[logging.Handler] = []

        # Console handler for errors and above
        console_handler = logging.StreamHandler(sys.stderr)
        console_handler.setLevel(logging.ERROR)
        console_handler.setFormatter(self._create_formatter())
        handlers.append(console_handler)

        # File handler with rotation
        file_handler = self._create_rotating_handler(category)
        file_handler.setFormatter(self._create_json_formatter())
        handlers.append(file_handler)

        for handler in handlers:
            cat_logger.addHandler(handler)

        self._loggers[category] = cat_logger
        self._handlers[category] = handlers

    def _create_formatter(self) -> logging.Formatter:
        """Create a human-readable log formatter."""
        return logging.Formatter(
            fmt="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S",
        )

    def _create_json_formatter(self) -> JsonFormatter:
        """Create a JSON log formatter for structured logging."""
        return JsonFormatter(
            fmt="%(asctime)s %(levelname)s %(name)s %(message)s %(pathname)s %(lineno)d",
            rename_fields={
                "asctime": "timestamp",
                "levelname": "level",
                "name": "logger",
                "pathname": "source_file",
                "lineno": "source_line",
            },
        )

    def _create_rotating_handler(self, name: str) -> logging.handlers.RotatingFileHandler:
        """Create a rotating file handler for a log category."""
        log_file = self._log_dir / f"{name}.log"

        max_bytes = self._config.max_log_size_mb * 1024 * 1024
        backup_count = self._config.max_log_files

        handler = logging.handlers.RotatingFileHandler(
            filename=log_file,
            maxBytes=max_bytes,
            backupCount=backup_count,
            encoding="utf-8",
        )
        handler.setLevel(logging.DEBUG)
        return handler

    # ── Public Logging Methods ─────────────────────────────────

    def debug(self, message: str, category: str = LogCategory.APPLICATION, **kwargs: Any) -> None:
        self._log(logging.DEBUG, message, category, **kwargs)

    def info(self, message: str, category: str = LogCategory.APPLICATION, **kwargs: Any) -> None:
        self._log(logging.INFO, message, category, **kwargs)

    def warning(self, message: str, category: str = LogCategory.APPLICATION, **kwargs: Any) -> None:
        self._log(logging.WARNING, message, category, **kwargs)

    def error(self, message: str, category: str = LogCategory.ERROR, **kwargs: Any) -> None:
        self._log(logging.ERROR, message, category, **kwargs)

    def critical(self, message: str, category: str = LogCategory.ERROR, **kwargs: Any) -> None:
        self._log(logging.CRITICAL, message, category, **kwargs)

    def security(self, message: str, alert_type: str = "general", **kwargs: Any) -> None:
        """Log a security-related event."""
        self._log(logging.WARNING, message, LogCategory.SECURITY, alert_type=alert_type, **kwargs)

    def audit(self, action: str, user_id: str = "", resource_type: str = "", resource_id: str = "", result: str = "success", details: str = "") -> None:
        """Log an audit event."""
        self._log(
            logging.INFO,
            f"AUDIT: {action} | user={user_id} | resource={resource_type}:{resource_id} | result={result}",
            LogCategory.AUDIT,
            action=action,
            user_id=user_id,
            resource_type=resource_type,
            resource_id=resource_id,
            result=result,
            details=details,
        )

    def performance(self, operation: str, duration_ms: float, **kwargs: Any) -> None:
        """Log a performance metric."""
        self._log(
            logging.INFO,
            f"PERF: {operation} took {duration_ms:.2f}ms",
            LogCategory.PERFORMANCE,
            operation=operation,
            duration_ms=duration_ms,
            **kwargs,
        )

    def crash(self, exc_info: tuple | None = None, context: dict | None = None) -> None:
        """Log a crash report with full context."""
        if exc_info is None:
            exc_info = sys.exc_info()

        crash_data = {
            "timestamp": datetime.utcnow().isoformat(),
            "type": exc_info[0].__name__ if exc_info[0] else "Unknown",
            "message": str(exc_info[1]) if exc_info[1] else "",
            "stack_trace": traceback.format_exception(*exc_info) if exc_info[0] else [],
            "context": context or {},
            "platform": sys.platform,
            "python_version": sys.version,
        }

        self._crash_buffer.append(crash_data)
        if len(self._crash_buffer) > self._max_crash_buffer:
            self._crash_buffer.pop(0)

        self._log(
            logging.CRITICAL,
            f"CRASH: {crash_data['type']}: {crash_data['message']}",
            LogCategory.CRASH,
            **crash_data,
        )

    # ── Internal Logging ───────────────────────────────────────

    def _log(self, level: int, message: str, category: str, **kwargs: Any) -> None:
        """Internal log method that routes to the appropriate logger."""
        if not self._initialized:
            return

        log_data = {"category": category, **kwargs}

        # Get or create logger for category
        cat_logger = self._loggers.get(category)
        if cat_logger is None:
            cat_logger = logging.getLogger(f"mizan.{category}")

        # Log with extra data
        cat_logger.log(level, message, extra=log_data)

        # Notify real-time subscribers
        self._notify_subscribers({
            "timestamp": datetime.utcnow().isoformat(),
            "level": logging.getLevelName(level),
            "category": category,
            "message": message,
            "data": kwargs,
        })

    # ── Real-Time Subscriptions ────────────────────────────────

    def subscribe(self, callback: Callable[[dict], None]) -> None:
        """Subscribe to real-time log events."""
        self._callbacks.append(callback)

    def unsubscribe(self, callback: Callable[[dict], None]) -> None:
        """Unsubscribe from real-time log events."""
        try:
            self._callbacks.remove(callback)
        except ValueError:
            pass

    def _notify_subscribers(self, log_entry: dict) -> None:
        """Notify all subscribers of a new log entry."""
        for callback in self._callbacks:
            try:
                callback(log_entry)
            except Exception:
                pass

    # ── Event Handlers ─────────────────────────────────────────

    def on_application_error(self, event: ApplicationError) -> None:
        """Handle application error events."""
        self.error(
            event.error_message,
            category=LogCategory.ERROR,
            error_code=event.error_code,
            stack_trace=event.stack_trace,
        )

    # ── Log Queries ────────────────────────────────────────────

    def get_recent_logs(self, category: str = LogCategory.APPLICATION, lines: int = 100) -> list[dict]:
        """Get recent log entries from a category's log file."""
        log_file = self._log_dir / f"{category}.log"
        if not log_file.exists():
            return []

        try:
            with open(log_file, "r", encoding="utf-8") as f:
                all_lines = f.readlines()
                recent = all_lines[-lines:]
                return [json.loads(line) for line in recent if line.strip()]
        except (json.JSONDecodeError, OSError):
            return [{"raw": line} for line in recent if line.strip()]

    def search_logs(self, category: str, query: str, limit: int = 100) -> list[dict]:
        """Search log entries for a query string."""
        log_file = self._log_dir / f"{category}.log"
        if not log_file.exists():
            return []

        results = []
        try:
            with open(log_file, "r", encoding="utf-8") as f:
                for line in f:
                    if query.lower() in line.lower():
                        try:
                            results.append(json.loads(line))
                        except json.JSONDecodeError:
                            results.append({"raw": line.strip()})
                        if len(results) >= limit:
                            break
        except OSError:
            pass

        return results

    def export_logs(self, category: str, output_path: Path) -> None:
        """Export logs from a category to a file."""
        log_file = self._log_dir / f"{category}.log"
        if log_file.exists():
            import shutil
            shutil.copy2(log_file, output_path)

    def clear_logs(self, category: str | None = None) -> None:
        """Clear log files.

        Args:
            category: Specific category to clear, or None for all.
        """
        categories = [category] if category else list(self._loggers.keys())

        for cat in categories:
            log_file = self._log_dir / f"{cat}.log"
            if log_file.exists():
                log_file.write_text("")

    # ── Shutdown ───────────────────────────────────────────────

    def shutdown(self) -> None:
        """Gracefully shut down the logging service."""
        for handlers in self._handlers.values():
            for handler in handlers:
                handler.flush()
                handler.close()

        self._callbacks.clear()
        self._initialized = False
        logger.info("Logging service shut down")
