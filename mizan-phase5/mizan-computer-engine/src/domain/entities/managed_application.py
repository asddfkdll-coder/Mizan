"""Managed Application entity."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum, auto
from typing import Optional

from src.domain.value_objects import ProcessId, ApplicationPath


class ApplicationState(Enum):
    """Application lifecycle states."""
    STOPPED = auto()
    STARTING = auto()
    RUNNING = auto()
    PAUSED = auto()
    STOPPING = auto()
    CRASHED = auto()


@dataclass(slots=True)
class ManagedApplication:
    """Represents a managed application instance."""

    name: str
    executable_path: ApplicationPath
    process_id: Optional[ProcessId] = None
    state: ApplicationState = ApplicationState.STOPPED
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    arguments: list[str] = field(default_factory=list)
    metadata: dict[str, str] = field(default_factory=dict)

    def is_running(self) -> bool:
        return self.state == ApplicationState.RUNNING

    def start(self) -> None:
        if self.state == ApplicationState.RUNNING:
            raise ApplicationAlreadyRunningError(self.name)
        self.state = ApplicationState.STARTING
        self.start_time = datetime.utcnow()

    def mark_running(self, process_id: ProcessId) -> None:
        self.process_id = process_id
        self.state = ApplicationState.RUNNING

    def stop(self) -> None:
        if self.state not in (ApplicationState.RUNNING, ApplicationState.PAUSED):
            raise ApplicationNotRunningError(self.name)
        self.state = ApplicationState.STOPPING

    def mark_stopped(self) -> None:
        self.state = ApplicationState.STOPPED
        self.end_time = datetime.utcnow()
        self.process_id = None

    def pause(self) -> None:
        if self.state != ApplicationState.RUNNING:
            raise ApplicationNotRunningError(self.name)
        self.state = ApplicationState.PAUSED

    def resume(self) -> None:
        if self.state != ApplicationState.PAUSED:
            raise ApplicationNotPausedError(self.name)
        self.state = ApplicationState.RUNNING

    def mark_crashed(self, error_message: str) -> None:
        self.state = ApplicationState.CRASHED
        self.metadata["error"] = error_message
        self.end_time = datetime.utcnow()


class ApplicationError(Exception):
    """Base application error."""
    pass


class ApplicationAlreadyRunningError(ApplicationError):
    """Application is already running."""
    def __init__(self, name: str) -> None:
        super().__init__(f"Application '{name}' is already running")


class ApplicationNotRunningError(ApplicationError):
    """Application is not running."""
    def __init__(self, name: str) -> None:
        super().__init__(f"Application '{name}' is not running")


class ApplicationNotPausedError(ApplicationError):
    """Application is not paused."""
    def __init__(self, name: str) -> None:
        super().__init__(f"Application '{name}' is not paused")
