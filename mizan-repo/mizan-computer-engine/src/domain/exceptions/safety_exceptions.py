"""Safety-related exceptions."""
from __future__ import annotations


class SafetyViolationError(Exception):
    """Base safety violation error."""
    pass


class DangerousOperationError(SafetyViolationError):
    """Operation is too dangerous to execute."""
    def __init__(self, operation: str, reason: str) -> None:
        super().__init__(f"Dangerous operation '{operation}': {reason}")


class UnauthorizedOperationError(SafetyViolationError):
    """Operation is not authorized."""
    def __init__(self, operation: str) -> None:
        super().__init__(f"Unauthorized operation: '{operation}'")
