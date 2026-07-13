"""Queue Item entity."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum, auto

from src.domain.entities.execution import Execution, ExecutionPriority
from src.domain.value_objects import OperationId


class QueueStatus(Enum):
    """Queue item status."""
    WAITING = auto()
    PROCESSING = auto()
    COMPLETED = auto()
    FAILED = auto()
    CANCELLED = auto()


@dataclass(slots=True)
class QueueItem:
    """Represents an item in the execution queue."""

    queue_id: OperationId
    execution: Execution
    status: QueueStatus = QueueStatus.WAITING
    created_at: datetime = field(default_factory=datetime.utcnow)
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    dependencies: list[OperationId] = field(default_factory=list)

    @property
    def priority(self) -> ExecutionPriority:
        return self.execution.priority

    @property
    def is_ready(self) -> bool:
        return self.status == QueueStatus.WAITING

    @property
    def wait_time_ms(self) -> float:
        now = datetime.utcnow()
        return (now - self.created_at).total_seconds() * 1000
