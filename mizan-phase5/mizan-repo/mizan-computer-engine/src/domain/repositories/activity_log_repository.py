"""Activity log repository interface."""
from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import datetime
from typing import Optional

from src.domain.entities.activity_log_entry import ActivityLogEntry, LogLevel, LogCategory


class ActivityLogRepository(ABC):
    """Repository for activity log entries."""

    @abstractmethod
    async def save(self, entry: ActivityLogEntry) -> None:
        """Save a log entry."""
        pass

    @abstractmethod
    async def get_by_time_range(
        self,
        start: datetime,
        end: datetime,
    ) -> list[ActivityLogEntry]:
        """Get log entries within a time range."""
        pass

    @abstractmethod
    async def get_by_level(
        self,
        level: LogLevel,
    ) -> list[ActivityLogEntry]:
        """Get log entries by level."""
        pass

    @abstractmethod
    async def get_by_category(
        self,
        category: LogCategory,
    ) -> list[ActivityLogEntry]:
        """Get log entries by category."""
        pass
