"""Execution repository interface."""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Optional

from src.domain.entities.execution import Execution
from src.domain.value_objects import ExecutionId


class ExecutionRepository(ABC):
    """Repository for execution persistence."""

    @abstractmethod
    async def save(self, execution: Execution) -> None:
        """Save an execution."""
        pass

    @abstractmethod
    async def get_by_id(self, execution_id: ExecutionId) -> Optional[Execution]:
        """Get execution by ID."""
        pass

    @abstractmethod
    async def get_active(self) -> list[Execution]:
        """Get all active executions."""
        pass

    @abstractmethod
    async def delete(self, execution_id: ExecutionId) -> None:
        """Delete an execution."""
        pass
