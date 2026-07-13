"""Application DTOs."""
from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import Optional


class ApplicationStateDTO(str, Enum):
    STOPPED = "stopped"
    STARTING = "starting"
    RUNNING = "running"
    PAUSED = "paused"
    STOPPING = "stopping"
    CRASHED = "crashed"


@dataclass(slots=True)
class ApplicationDTO:
    """Application data transfer object."""
    name: str
    executable_path: str
    state: ApplicationStateDTO = ApplicationStateDTO.STOPPED
    process_id: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    arguments: list[str] = field(default_factory=list)
    metadata: dict[str, str] = field(default_factory=dict)
