"""Safety Rule entity."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum, auto
from typing import Any, Optional


class RuleSeverity(Enum):
    """Safety rule severity levels."""
    BLOCKING = auto()
    WARNING = auto()
    INFO = auto()


class RuleCategory(Enum):
    """Safety rule categories."""
    FILE_SYSTEM = auto()
    NETWORK = auto()
    REGISTRY = auto()
    PROCESS = auto()
    UI_INTERACTION = auto()
    DATA_ACCESS = auto()
    SYSTEM_CONFIG = auto()


@dataclass(slots=True)
class SafetyRule:
    """Represents a safety validation rule."""

    rule_id: str
    name: str
    description: str
    category: RuleCategory
    severity: RuleSeverity
    pattern: str
    is_active: bool = True
    created_at: datetime = field(default_factory=datetime.utcnow)
    metadata: dict[str, Any] = field(default_factory=dict)

    def matches(self, action: str) -> bool:
        """Check if an action matches this rule pattern."""
        import re
        return bool(re.search(self.pattern, action, re.IGNORECASE))
