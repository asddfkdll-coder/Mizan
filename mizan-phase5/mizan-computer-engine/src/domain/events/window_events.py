"""Window-related domain events."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from src.domain.value_objects import WindowId


@dataclass(frozen=True, slots=True)
class WindowOpened:
    """Event: Window has been opened."""
    window_id: WindowId
    title: str
    process_name: str
    timestamp: datetime


@dataclass(frozen=True, slots=True)
class WindowClosed:
    """Event: Window has been closed."""
    window_id: WindowId
    title: str
    timestamp: datetime


@dataclass(frozen=True, slots=True)
class WindowFocused:
    """Event: Window has been focused."""
    window_id: WindowId
    title: str
    timestamp: datetime
