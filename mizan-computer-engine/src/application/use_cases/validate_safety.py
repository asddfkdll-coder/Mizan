"""Validate safety use case."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from src.domain.entities.safety_rule import SafetyRule, RuleCategory, RuleSeverity
from src.domain.exceptions.safety_exceptions import SafetyViolationError
from src.infrastructure.safety.safety_layer import SafetyLayer
from src.infrastructure.logging.activity_logger import ActivityLogger


@dataclass(slots=True)
class ValidateSafetyUseCase:
    """Use case for safety validation."""

    safety_layer: SafetyLayer
    logger: ActivityLogger

    async def validate_action(
        self,
        action: str,
        context: dict[str, Any] | None = None,
    ) -> dict:
        """Validate an action for safety.

        Returns:
            Dict with 'safe' boolean and 'reasons' list
        """
        is_safe = await self.safety_layer.is_safe(action, context)
        reasons = []

        if not is_safe:
            rules = self.safety_layer.get_violated_rules(action, context)
            reasons = [r.description for r in rules]
            await self.logger.log_safety_violation(action, reasons)

        return {"safe": is_safe, "reasons": reasons}

    async def add_rule(
        self,
        rule_id: str,
        name: str,
        description: str,
        category: str,
        severity: str,
        pattern: str,
    ) -> None:
        """Add a safety rule."""
        rule = SafetyRule(
            rule_id=rule_id,
            name=name,
            description=description,
            category=RuleCategory[category.upper()],
            severity=RuleSeverity[severity.upper()],
            pattern=pattern,
        )
        await self.safety_layer.add_rule(rule)
        await self.logger.log_safety_rule_added(rule_id, name)

    async def list_rules(self) -> list[dict]:
        """List all active safety rules."""
        rules = await self.safety_layer.get_active_rules()
        return [
            {
                "rule_id": r.rule_id,
                "name": r.name,
                "description": r.description,
                "category": r.category.name,
                "severity": r.severity.name,
                "pattern": r.pattern,
            }
            for r in rules
        ]
