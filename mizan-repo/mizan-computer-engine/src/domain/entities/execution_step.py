"""Execution Step entity."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum, auto
from typing import Any, Optional

from src.domain.value_objects import ExecutionId


class StepStatus(Enum):
    """Execution step status."""
    PENDING = auto()
    RUNNING = auto()
    COMPLETED = auto()
    FAILED = auto()
    SKIPPED = auto()
    RETRYING = auto()


class StepType(Enum):
    """Types of execution steps."""
    CLICK = auto()
    TYPE = auto()
    WAIT = auto()
    LAUNCH = auto()
    CLOSE = auto()
    FOCUS = auto()
    SCROLL = auto()
    HOTKEY = auto()
    SCREENSHOT = auto()
    CUSTOM = auto()


@dataclass(slots=True)
class ExecutionStep:
    """Represents a single execution step."""

    step_number: int
    step_type: StepType
    description: str
    status: StepStatus = StepStatus.PENDING
    execution_id: Optional[ExecutionId] = None
    parameters: dict[str, Any] = field(default_factory=dict)
    result: Optional[Any] = None
    error: Optional[str] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    retry_count: int = 0
    max_retries: int = 3

    def start(self) -> None:
        self.status = StepStatus.RUNNING
        self.start_time = datetime.utcnow()

    def complete(self, result: Any) -> None:
        self.status = StepStatus.COMPLETED
        self.result = result
        self.end_time = datetime.utcnow()

    def fail(self, error: str) -> None:
        self.status = StepStatus.FAILED
        self.error = error
        self.end_time = datetime.utcnow()

    def skip(self) -> None:
        self.status = StepStatus.SKIPPED
        self.end_time = datetime.utcnow()

    def retry(self) -> None:
        self.retry_count += 1
        self.status = StepStatus.RETRYING

    def can_retry(self) -> bool:
        return self.retry_count < self.max_retries

    @property
    def duration_ms(self) -> Optional[float]:
        if self.start_time and self.end_time:
            return (self.end_time - self.start_time).total_seconds() * 1000
        return None
