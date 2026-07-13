"""Queue DTOs."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
from typing import Optional


class QueueStatusDTO(str, Enum):
    WAITING = "waiting"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


@dataclass(slots=True)
class QueueItemDTO:
    """Queue item data transfer object."""
    queue_id: str
    execution: dict
    status: QueueStatusDTO = QueueStatusDTO.WAITING
    created_at: str = ""
    priority: str = "normal"
    dependencies: list[str] = field(default_factory=list)
