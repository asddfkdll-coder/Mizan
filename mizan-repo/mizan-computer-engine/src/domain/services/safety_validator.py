"""Safety validation service."""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any

from src.domain.entities.safety_rule import SafetyRule
from src.domain.exceptions.safety_exceptions import SafetyViolationError


class SafetyValidator(ABC):
    """Validates operations against safety rules."""

    @abstractmethod
    def validate(self, action: str, context: dict[str, Any] | None = None) -> None:
        """Validate an action against safety rules.

        Args:
            action: The action to validate
            context: Additional context for validation

        Raises:
            SafetyViolationError: If the action violates a safety rule
        """
        pass

    @abstractmethod
    def add_rule(self, rule: SafetyRule) -> None:
        """Add a safety rule."""
        pass

    @abstractmethod
    def remove_rule(self, rule_id: str) -> None:
        """Remove a safety rule."""
        pass

    @abstractmethod
    def get_active_rules(self) -> list[SafetyRule]:
        """Get all active safety rules."""
        pass

    @abstractmethod
    def is_safe(self, action: str, context: dict[str, Any] | None = None) -> bool:
        """Check if an action is safe without raising."""
        pass
