"""Safety Layer - prevents dangerous operations and validates actions."""
from __future__ import annotations

import os
import re
from dataclasses import dataclass, field
from typing import Any, Optional

from src.domain.entities.safety_rule import SafetyRule, RuleCategory, RuleSeverity
from src.domain.exceptions.safety_exceptions import DangerousOperationError
from src.infrastructure.config.settings import get_settings


@dataclass(slots=True)
class SafetyLayer:
    """Validates and enforces safety rules for all operations."""

    def __post_init__(self) -> None:
        self._settings = get_settings()
        self._rules: dict[str, SafetyRule] = {}
        self._load_default_rules()

    def add_rule(self, rule: SafetyRule) -> None:
        """Add a safety rule."""
        self._rules[rule.rule_id] = rule

    def remove_rule(self, rule_id: str) -> None:
        """Remove a safety rule."""
        self._rules.pop(rule_id, None)

    def get_active_rules(self) -> list[SafetyRule]:
        """Get all active safety rules."""
        return [r for r in self._rules.values() if r.is_active]

    def is_safe(self, action: str, context: dict[str, Any] | None = None) -> bool:
        """Check if an action is safe.

        Args:
            action: The action to check
            context: Additional context

        Returns:
            True if safe, False otherwise
        """
        try:
            self.validate(action, context)
            return True
        except DangerousOperationError:
            return False

    def validate(self, action: str, context: dict[str, Any] | None = None) -> None:
        """Validate an action against all safety rules.

        Args:
            action: The action to validate
            context: Additional context for validation

        Raises:
            DangerousOperationError: If action violates a BLOCKING rule
        """
        context = context or {}
        violated_rules = self.get_violated_rules(action, context)

        blocking = [r for r in violated_rules if r.severity == RuleSeverity.BLOCKING]
        if blocking:
            reasons = ", ".join(r.description for r in blocking)
            raise DangerousOperationError(action, reasons)

    def get_violated_rules(
        self,
        action: str,
        context: dict[str, Any],
    ) -> list[SafetyRule]:
        """Get all rules violated by an action."""
        violated = []
        for rule in self.get_active_rules():
            if rule.matches(action):
                violated.append(rule)
        return violated

    def _load_default_rules(self) -> None:
        """Load the default safety rules."""
        defaults = [
            # File system rules
            SafetyRule(
                rule_id="fs_no_delete_system",
                name="No System File Deletion",
                description="Prevents deletion of system files and directories",
                category=RuleCategory.FILE_SYSTEM,
                severity=RuleSeverity.BLOCKING,
                pattern=r"(del|remove|rmdir).*(Windows|System32|Program Files|Users)",
            ),
            SafetyRule(
                rule_id="fs_no_format",
                name="No Disk Formatting",
                description="Prevents disk formatting operations",
                category=RuleCategory.FILE_SYSTEM,
                severity=RuleSeverity.BLOCKING,
                pattern=r"(format|diskpart|mkfs)",
            ),
            # Registry rules
            SafetyRule(
                rule_id="reg_no_edit",
                name="No Registry Editing",
                description="Prevents registry modifications",
                category=RuleCategory.REGISTRY,
                severity=RuleSeverity.BLOCKING,
                pattern=r"(regedit|reg add|reg delete|reg import)",
            ),
            # Network rules
            SafetyRule(
                rule_id="net_no_disable",
                name="No Network Disable",
                description="Prevents disabling network adapters",
                category=RuleCategory.NETWORK,
                severity=RuleSeverity.BLOCKING,
                pattern=r"(netsh.*disable|ipconfig.*release|disable-netadapter)",
            ),
            # Process rules
            SafetyRule(
                rule_id="proc_no_critical_kill",
                name="No Critical Process Kill",
                description="Prevents killing critical system processes",
                category=RuleCategory.PROCESS,
                severity=RuleSeverity.BLOCKING,
                pattern=r"(taskkill.*(csrss|wininit|services|lsass|svchost|smss|crss))",
            ),
            SafetyRule(
                rule_id="proc_no_shutdown",
                name="No System Shutdown",
                description="Prevents system shutdown or restart",
                category=RuleCategory.PROCESS,
                severity=RuleSeverity.BLOCKING,
                pattern=r"(shutdown|restart|poweroff|reboot)",
            ),
            # UI interaction rules
            SafetyRule(
                rule_id="ui_no_admin_prompts",
                name="No Admin Prompt Interaction",
                description="Prevents interacting with UAC/admin prompts",
                category=RuleCategory.UI_INTERACTION,
                severity=RuleSeverity.BLOCKING,
                pattern=r"(uac|user account control|administrator.*password)",
            ),
            # Data access rules
            SafetyRule(
                rule_id="data_no_delete_db",
                name="No Database Deletion",
                description="Prevents database deletion operations",
                category=RuleCategory.DATA_ACCESS,
                severity=RuleSeverity.BLOCKING,
                pattern=r"(drop database|drop table.*all|delete from.*where 1=1)",
            ),
        ]

        for rule in defaults:
            self._rules[rule.rule_id] = rule
