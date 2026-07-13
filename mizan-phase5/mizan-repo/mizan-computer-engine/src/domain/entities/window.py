"""Window entity."""
from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum, auto
from typing import Optional

from src.domain.value_objects import WindowId, ScreenRegion


class WindowState(Enum):
    """Window states."""
    MINIMIZED = auto()
    NORMAL = auto()
    MAXIMIZED = auto()
    HIDDEN = auto()
    CLOSED = auto()


@dataclass(slots=True)
class Window:
    """Represents a managed window."""

    window_id: WindowId
    title: str
    process_name: str
    state: WindowState = WindowState.NORMAL
    region: Optional[ScreenRegion] = None
    is_active: bool = False
    metadata: dict[str, str] = field(default_factory=dict)

    def activate(self) -> None:
        self.is_active = True

    def deactivate(self) -> None:
        self.is_active = False

    def minimize(self) -> None:
        self.state = WindowState.MINIMIZED

    def maximize(self) -> None:
        self.state = WindowState.MAXIMIZED

    def restore(self) -> None:
        self.state = WindowState.NORMAL

    def close(self) -> None:
        self.state = WindowState.CLOSED

    def is_visible(self) -> bool:
        return self.state in (WindowState.NORMAL, WindowState.MAXIMIZED)
