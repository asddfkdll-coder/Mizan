"""Window repository interface."""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Optional

from src.domain.entities.window import Window
from src.domain.value_objects import WindowId


class WindowRepository(ABC):
    """Repository for window state persistence."""

    @abstractmethod
    async def save(self, window: Window) -> None:
        """Save a window."""
        pass

    @abstractmethod
    async def get_by_id(self, window_id: WindowId) -> Optional[Window]:
        """Get window by ID."""
        pass

    @abstractmethod
    async def get_all(self) -> list[Window]:
        """Get all tracked windows."""
        pass

    @abstractmethod
    async def delete(self, window_id: WindowId) -> None:
        """Delete a window."""
        pass
