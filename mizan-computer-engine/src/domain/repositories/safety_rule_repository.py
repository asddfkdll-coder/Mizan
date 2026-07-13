"""Safety rule repository interface."""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Optional

from src.domain.entities.safety_rule import SafetyRule


class SafetyRuleRepository(ABC):
    """Repository for safety rules."""

    @abstractmethod
    async def save(self, rule: SafetyRule) -> None:
        """Save a safety rule."""
        pass

    @abstractmethod
    async def get_by_id(self, rule_id: str) -> Optional[SafetyRule]:
        """Get rule by ID."""
        pass

    @abstractmethod
    async def get_active(self) -> list[SafetyRule]:
        """Get all active rules."""
        pass

    @abstractmethod
    async def delete(self, rule_id: str) -> None:
        """Delete a rule."""
        pass
