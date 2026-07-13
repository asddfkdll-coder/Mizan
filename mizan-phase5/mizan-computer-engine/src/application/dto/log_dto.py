"""Activity log DTOs."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
from typing import Any, Optional


class LogLevelDTO(str, Enum):
    DEBUG = "debug"
    INFO = "info"
    WARNING = "warning"
    ERROR = "error"
    CRITICAL = "critical"


class LogCategoryDTO(str, Enum):
    APPLICATION = "application"
    WINDOW = "window"
    EXECUTION = "execution"
    QUEUE = "queue"
    SAFETY = "safety"
    SYSTEM = "system"
    USER_ACTION = "user_action"


@dataclass(slots=True)
class ActivityLogEntryDTO:
    """Activity log entry data transfer object."""
    log_id: str
    timestamp: str
    level: LogLevelDTO
    category: LogCategoryDTO
    message: str
    source: str = "unknown"
    execution_id: Optional[str] = None
    details: dict[str, Any] = field(default_factory=dict)
    correlation_id: Optional[str] = None
