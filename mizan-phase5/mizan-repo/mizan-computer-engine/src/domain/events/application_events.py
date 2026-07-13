"""Application-related domain events."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from src.domain.value_objects import ProcessId


@dataclass(frozen=True, slots=True)
class ApplicationLaunched:
    """Event: Application has been launched."""
    application_name: str
    process_id: ProcessId
    timestamp: datetime


@dataclass(frozen=True, slots=True)
class ApplicationClosed:
    """Event: Application has been closed."""
    application_name: str
    process_id: ProcessId
    exit_code: int
    timestamp: datetime


@dataclass(frozen=True, slots=True)
class ApplicationCrashed:
    """Event: Application has crashed."""
    application_name: str
    process_id: ProcessId
    error: str
    timestamp: datetime
