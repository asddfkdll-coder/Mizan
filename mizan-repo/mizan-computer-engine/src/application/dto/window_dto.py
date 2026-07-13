"""Window DTOs."""
from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import Optional


class WindowStateDTO(str, Enum):
    MINIMIZED = "minimized"
    NORMAL = "normal"
    MAXIMIZED = "maximized"
    HIDDEN = "hidden"
    CLOSED = "closed"


@dataclass(slots=True)
class WindowDTO:
    """Window data transfer object."""
    window_id: str
    title: str
    process_name: str
    state: WindowStateDTO = WindowStateDTO.NORMAL
    is_active: bool = False
    x: Optional[int] = None
    y: Optional[int] = None
    width: Optional[int] = None
    height: Optional[int] = None
    metadata: dict[str, str] = field(default_factory=dict)
