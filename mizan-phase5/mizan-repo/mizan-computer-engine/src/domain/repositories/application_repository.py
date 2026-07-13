"""Application repository interface."""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Optional

from src.domain.entities.managed_application import ManagedApplication


class ApplicationRepository(ABC):
    """Repository for managed applications."""

    @abstractmethod
    async def save(self, application: ManagedApplication) -> None:
        """Save an application."""
        pass

    @abstractmethod
    async def get_by_name(self, name: str) -> Optional[ManagedApplication]:
        """Get application by name."""
        pass

    @abstractmethod
    async def get_all(self) -> list[ManagedApplication]:
        """Get all managed applications."""
        pass

    @abstractmethod
    async def delete(self, name: str) -> None:
        """Delete an application."""
        pass
