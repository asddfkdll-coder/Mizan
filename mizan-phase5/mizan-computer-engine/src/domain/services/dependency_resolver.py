"""Dependency resolution service."""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any

from src.domain.value_objects import OperationId
from src.domain.exceptions.queue_exceptions import DependencyCycleError


class DependencyResolver(ABC):
    """Resolves execution dependencies."""

    @abstractmethod
    def resolve_order(
        self,
        items: dict[OperationId, list[OperationId]],
    ) -> list[OperationId]:
        """Resolve execution order based on dependencies.

        Args:
            items: Mapping of item IDs to their dependencies

        Returns:
            Ordered list of item IDs

        Raises:
            DependencyCycleError: If a circular dependency is detected
        """
        pass

    @abstractmethod
    def has_cycle(
        self,
        items: dict[OperationId, list[OperationId]],
    ) -> bool:
        """Check if dependencies contain a cycle."""
        pass
