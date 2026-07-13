"""Execution aggregate root."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum, auto
from typing import Any, Optional

from src.domain.entities.execution_step import ExecutionStep, StepStatus
from src.domain.events.execution_events import (
    ExecutionStarted,
    ExecutionCompleted,
    ExecutionFailed,
    ExecutionCancelled,
)
from src.domain.value_objects import ExecutionId


class ExecutionStatus(Enum):
    """Overall execution status."""
    PENDING = auto()
    RUNNING = auto()
    COMPLETED = auto()
    FAILED = auto()
    CANCELLED = auto()
    PAUSED = auto()


class ExecutionPriority(Enum):
    """Execution priority levels."""
    CRITICAL = 1
    HIGH = 2
    NORMAL = 3
    LOW = 4
    BACKGROUND = 5


@dataclass(slots=True)
class Execution:
    """Represents a complete execution workflow."""

    execution_id: ExecutionId
    name: str
    description: str
    status: ExecutionStatus = ExecutionStatus.PENDING
    priority: ExecutionPriority = ExecutionPriority.NORMAL
    steps: list[ExecutionStep] = field(default_factory=list)
    current_step_index: int = 0
    created_at: datetime = field(default_factory=datetime.utcnow)
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    metadata: dict[str, Any] = field(default_factory=dict)
    tags: list[str] = field(default_factory=list)

    def start(self) -> ExecutionStarted:
        self.status = ExecutionStatus.RUNNING
        self.started_at = datetime.utcnow()
        return ExecutionStarted(
            execution_id=self.execution_id,
            name=self.name,
            timestamp=self.started_at,
        )

    def add_step(self, step: ExecutionStep) -> None:
        step.execution_id = self.execution_id
        self.steps.append(step)

    def get_current_step(self) -> Optional[ExecutionStep]:
        if 0 <= self.current_step_index < len(self.steps):
            return self.steps[self.current_step_index]
        return None

    def advance(self) -> bool:
        if self.current_step_index < len(self.steps) - 1:
            self.current_step_index += 1
            return True
        return False

    def complete(self) -> ExecutionCompleted:
        self.status = ExecutionStatus.COMPLETED
        self.completed_at = datetime.utcnow()
        return ExecutionCompleted(
            execution_id=self.execution_id,
            total_steps=len(self.steps),
            duration_ms=self.duration_ms or 0.0,
            timestamp=self.completed_at,
        )

    def fail(self, error: str) -> ExecutionFailed:
        self.status = ExecutionStatus.FAILED
        self.completed_at = datetime.utcnow()
        return ExecutionFailed(
            execution_id=self.execution_id,
            error=error,
            failed_step=self.current_step_index,
            timestamp=self.completed_at,
        )

    def cancel(self) -> ExecutionCancelled:
        self.status = ExecutionStatus.CANCELLED
        self.completed_at = datetime.utcnow()
        return ExecutionCancelled(
            execution_id=self.execution_id,
            cancelled_step=self.current_step_index,
            timestamp=self.completed_at,
        )

    def pause(self) -> None:
        if self.status == ExecutionStatus.RUNNING:
            self.status = ExecutionStatus.PAUSED

    def resume(self) -> None:
        if self.status == ExecutionStatus.PAUSED:
            self.status = ExecutionStatus.RUNNING

    @property
    def is_active(self) -> bool:
        return self.status == ExecutionStatus.RUNNING

    @property
    def duration_ms(self) -> Optional[float]:
        if self.started_at:
            end = self.completed_at or datetime.utcnow()
            return (end - self.started_at).total_seconds() * 1000
        return None

    @property
    def progress_percentage(self) -> float:
        if not self.steps:
            return 0.0
        completed = sum(1 for s in self.steps if s.status == StepStatus.COMPLETED)
        return (completed / len(self.steps)) * 100
