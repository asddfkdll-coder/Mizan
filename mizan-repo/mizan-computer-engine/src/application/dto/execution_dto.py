"""Execution DTOs."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
from typing import Any, Optional


class ExecutionStatusDTO(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"
    PAUSED = "paused"


class ExecutionPriorityDTO(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    NORMAL = "normal"
    LOW = "low"
    BACKGROUND = "background"


class StepTypeDTO(str, Enum):
    CLICK = "click"
    TYPE = "type"
    WAIT = "wait"
    LAUNCH = "launch"
    CLOSE = "close"
    FOCUS = "focus"
    SCROLL = "scroll"
    HOTKEY = "hotkey"
    SCREENSHOT = "screenshot"
    CUSTOM = "custom"


class StepStatusDTO(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    SKIPPED = "skipped"
    RETRYING = "retrying"


@dataclass(slots=True)
class ExecutionStepDTO:
    """Execution step data transfer object."""
    step_number: int
    step_type: StepTypeDTO
    description: str
    status: StepStatusDTO = StepStatusDTO.PENDING
    parameters: dict[str, Any] = field(default_factory=dict)
    result: Optional[Any] = None
    error: Optional[str] = None
    retry_count: int = 0
    max_retries: int = 3
    duration_ms: Optional[float] = None


@dataclass(slots=True)
class ExecutionDTO:
    """Execution data transfer object."""
    execution_id: str
    name: str
    description: str
    status: ExecutionStatusDTO = ExecutionStatusDTO.PENDING
    priority: ExecutionPriorityDTO = ExecutionPriorityDTO.NORMAL
    steps: list[ExecutionStepDTO] = field(default_factory=list)
    current_step: int = 0
    progress_percentage: float = 0.0
    duration_ms: Optional[float] = None
    created_at: str = ""
    tags: list[str] = field(default_factory=list)
