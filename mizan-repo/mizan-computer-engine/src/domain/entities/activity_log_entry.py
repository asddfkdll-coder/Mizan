"""Activity Log Entry entity."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum, auto
from typing import Any, Optional

from src.domain.value_objects import ExecutionId, OperationId


class LogLevel(Enum):
    """Log severity levels."""
    DEBUG = auto()
    INFO = auto()
    WARNING = auto()
    ERROR = auto()
    CRITICAL = auto()


class LogCategory(Enum):
    """Log entry categories."""
    APPLICATION = auto()
    WINDOW = auto()
    EXECUTION = auto()
    QUEUE = auto()
    SAFETY = auto()
    SYSTEM = auto()
    USER_ACTION = auto()


@dataclass(slots=True)
class ActivityLogEntry:
    """Represents a single activity log entry."""

    log_id: OperationId
    timestamp: datetime
    level: LogLevel
    category: LogCategory
    message: str
    execution_id: Optional[ExecutionId] = None
    source: str = "unknown"
    details: dict[str, Any] = field(default_factory=dict)
    correlation_id: Optional[str] = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "log_id": str(self.log_id),
            "timestamp": self.timestamp.isoformat(),
            "level": self.level.name,
            "category": self.category.name,
            "message": self.message,
            "execution_id": str(self.execution_id) if self.execution_id else None,
            "source": self.source,
            "details": self.details,
            "correlation_id": self.correlation_id,
        }
