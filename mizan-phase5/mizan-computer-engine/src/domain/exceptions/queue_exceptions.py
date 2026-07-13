"""Queue-related exceptions."""
from __future__ import annotations


class QueueError(Exception):
    """Base queue error."""
    pass


class QueueFullError(QueueError):
    """Queue is full."""
    def __init__(self, max_size: int) -> None:
        super().__init__(f"Queue is full (max size: {max_size})")


class QueueItemNotFoundError(QueueError):
    """Queue item not found."""
    def __init__(self, item_id: str) -> None:
        super().__init__(f"Queue item '{item_id}' not found")


class DependencyCycleError(QueueError):
    """Circular dependency detected."""
    def __init__(self, cycle: str) -> None:
        super().__init__(f"Circular dependency detected: {cycle}")
