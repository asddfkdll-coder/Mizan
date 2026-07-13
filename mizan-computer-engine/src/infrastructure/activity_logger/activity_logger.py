"""Activity Logger - records all operations, steps, errors, and results."""
from __future__ import annotations

import asyncio
import json
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Optional
from pathlib import Path

import structlog

from src.domain.entities.activity_log_entry import (
    ActivityLogEntry,
    LogLevel,
    LogCategory,
)
from src.domain.value_objects import OperationId
from src.infrastructure.config.settings import get_settings


logger = structlog.get_logger(__name__)


@dataclass(slots=True)
class ActivityLogger:
    """Central activity logger for all system operations."""

    def __post_init__(self) -> None:
        self._settings = get_settings()
        self._buffer: list[ActivityLogEntry] = []
        self._buffer_size = 100
        self._lock = asyncio.Lock()
        self._structlog = structlog.get_logger("mizan.activity")

    async def log(
        self,
        level: LogLevel,
        category: LogCategory,
        message: str,
        execution_id: Optional[str] = None,
        source: str = "system",
        details: dict[str, Any] | None = None,
        correlation_id: Optional[str] = None,
    ) -> ActivityLogEntry:
        """Create a log entry.

        Args:
            level: Log level
            category: Log category
            message: Log message
            execution_id: Associated execution ID
            source: Log source
            details: Additional details
            correlation_id: Correlation ID

        Returns:
            The created log entry
        """
        entry = ActivityLogEntry(
            log_id=OperationId(),
            timestamp=datetime.utcnow(),
            level=level,
            category=category,
            message=message,
            execution_id=OperationId(execution_id) if execution_id else None,
            source=source,
            details=details or {},
            correlation_id=correlation_id,
        )

        await self._write(entry)
        return entry

    async def _write(self, entry: ActivityLogEntry) -> None:
        """Write log entry to all outputs."""
        # Write to structlog
        log_data = {
            "log_id": str(entry.log_id),
            "category": entry.category.name,
            "source": entry.source,
            "execution_id": str(entry.execution_id) if entry.execution_id else None,
            "correlation_id": entry.correlation_id,
            "details": entry.details,
        }

        log_method = getattr(self._structlog, entry.level.name.lower())
        log_method(entry.message, **log_data)

        # Buffer for batch writing
        async with self._lock:
            self._buffer.append(entry)
            if len(self._buffer) >= self._buffer_size:
                await self._flush()

    async def _flush(self) -> None:
        """Flush buffer to persistent storage."""
        if not self._buffer:
            return

        if self._settings.log_file:
            await self._write_to_file(self._buffer)

        self._buffer.clear()

    async def _write_to_file(self, entries: list[ActivityLogEntry]) -> None:
        """Write entries to log file."""
        log_file = Path(self._settings.log_file)
        log_file.parent.mkdir(parents=True, exist_ok=True)

        lines = []
        for entry in entries:
            lines.append(json.dumps(entry.to_dict(), ensure_ascii=False))

        async with asyncio.Lock():
            with open(log_file, "a", encoding="utf-8") as f:
                f.write("\n".join(lines) + "\n")

    # Convenience methods for common log types

    async def log_application_launched(
        self,
        app_name: str,
        process_id: str,
    ) -> None:
        await self.log(
            level=LogLevel.INFO,
            category=LogCategory.APPLICATION,
            message=f"Application launched: {app_name}",
            details={"app_name": app_name, "process_id": process_id},
        )

    async def log_application_closed(self, app_name: str) -> None:
        await self.log(
            level=LogLevel.INFO,
            category=LogCategory.APPLICATION,
            message=f"Application closed: {app_name}",
            details={"app_name": app_name},
        )

    async def log_application_registered(
        self,
        app_name: str,
        path: str,
    ) -> None:
        await self.log(
            level=LogLevel.INFO,
            category=LogCategory.APPLICATION,
            message=f"Application registered: {app_name}",
            details={"app_name": app_name, "path": path},
        )

    async def log_window_focused(self, window_title: str) -> None:
        await self.log(
            level=LogLevel.INFO,
            category=LogCategory.WINDOW,
            message=f"Window focused: {window_title}",
            details={"window_title": window_title},
        )

    async def log_window_closed(self, window_title: str) -> None:
        await self.log(
            level=LogLevel.INFO,
            category=LogCategory.WINDOW,
            message=f"Window closed: {window_title}",
            details={"window_title": window_title},
        )

    async def log_execution_created(self, name: str) -> None:
        await self.log(
            level=LogLevel.INFO,
            category=LogCategory.EXECUTION,
            message=f"Execution created: {name}",
            details={"name": name},
        )

    async def log_execution_started(self, name: str) -> None:
        await self.log(
            level=LogLevel.INFO,
            category=LogCategory.EXECUTION,
            message=f"Execution started: {name}",
            details={"name": name},
        )

    async def log_execution_completed(self, name: str, duration_ms: float) -> None:
        await self.log(
            level=LogLevel.INFO,
            category=LogCategory.EXECUTION,
            message=f"Execution completed: {name} ({duration_ms:.0f}ms)",
            details={"name": name, "duration_ms": duration_ms},
        )

    async def log_execution_cancelled(self, name: str) -> None:
        await self.log(
            level=LogLevel.WARNING,
            category=LogCategory.EXECUTION,
            message=f"Execution cancelled: {name}",
            details={"name": name},
        )

    async def log_execution_failed(self, name: str, error: str) -> None:
        await self.log(
            level=LogLevel.ERROR,
            category=LogCategory.EXECUTION,
            message=f"Execution failed: {name} - {error}",
            details={"name": name, "error": error},
        )

    async def log_queue_item_added(self, execution_id: str) -> None:
        await self.log(
            level=LogLevel.INFO,
            category=LogCategory.QUEUE,
            message=f"Queue item added: {execution_id}",
            details={"execution_id": execution_id},
        )

    async def log_queue_item_cancelled(self, queue_id: str) -> None:
        await self.log(
            level=LogLevel.INFO,
            category=LogCategory.QUEUE,
            message=f"Queue item cancelled: {queue_id}",
            details={"queue_id": queue_id},
        )

    async def log_safety_violation(self, action: str, reasons: list[str]) -> None:
        await self.log(
            level=LogLevel.WARNING,
            category=LogCategory.SAFETY,
            message=f"Safety violation: {action}",
            details={"action": action, "reasons": reasons},
        )

    async def log_safety_rule_added(self, rule_id: str, name: str) -> None:
        await self.log(
            level=LogLevel.INFO,
            category=LogCategory.SAFETY,
            message=f"Safety rule added: {name}",
            details={"rule_id": rule_id, "name": name},
        )

    async def log_step_completed(
        self,
        execution_id: str,
        step_number: int,
        duration_ms: float,
    ) -> None:
        await self.log(
            level=LogLevel.DEBUG,
            category=LogCategory.EXECUTION,
            message=f"Step {step_number} completed ({duration_ms:.0f}ms)",
            execution_id=execution_id,
            details={
                "step_number": step_number,
                "duration_ms": duration_ms,
            },
        )

    async def close(self) -> None:
        """Flush remaining logs and close."""
        async with self._lock:
            await self._flush()
