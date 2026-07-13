"""Execution-related domain events."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Any, Optional

from src.domain.value_objects import ExecutionId


@dataclass(frozen=True, slots=True)
class ExecutionStarted:
    """Event: Execution has started."""
    execution_id: ExecutionId
    name: str
    timestamp: datetime


@dataclass(frozen=True, slots=True)
class ExecutionCompleted:
    """Event: Execution has completed successfully."""
    execution_id: ExecutionId
    total_steps: int
    duration_ms: float
    timestamp: datetime


@dataclass(frozen=True, slots=True)
class ExecutionFailed:
    """Event: Execution has failed."""
    execution_id: ExecutionId
    error: str
    failed_step: int
    timestamp: datetime


@dataclass(frozen=True, slots=True)
class ExecutionCancelled:
    """Event: Execution was cancelled."""
    execution_id: ExecutionId
    cancelled_step: int
    timestamp: datetime


@dataclass(frozen=True, slots=True)
class ExecutionStepStarted:
    """Event: An execution step has started."""
    execution_id: ExecutionId
    step_number: int
    step_type: str
    timestamp: datetime


@dataclass(frozen=True, slots=True)
class ExecutionStepCompleted:
    """Event: An execution step has completed."""
    execution_id: ExecutionId
    step_number: int
    result: Any
    timestamp: datetime


@dataclass(frozen=True, slots=True)
class ExecutionStepFailed:
    """Event: An execution step has failed."""
    execution_id: ExecutionId
    step_number: int
    error: str
    timestamp: datetime
