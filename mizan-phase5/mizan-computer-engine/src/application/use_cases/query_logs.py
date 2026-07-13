"""Query logs use case."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Optional

from src.application.dto.log_dto import ActivityLogEntryDTO, LogLevelDTO, LogCategoryDTO
from src.domain.entities.activity_log_entry import LogLevel, LogCategory
from src.domain.repositories.activity_log_repository import ActivityLogRepository


@dataclass(slots=True)
class QueryLogsUseCase:
    """Use case for querying activity logs."""

    repository: ActivityLogRepository

    async def get_logs_by_time_range(
        self,
        start: str,
        end: str,
    ) -> list[ActivityLogEntryDTO]:
        """Get logs within time range."""
        start_dt = datetime.fromisoformat(start)
        end_dt = datetime.fromisoformat(end)
        entries = await self.repository.get_by_time_range(start_dt, end_dt)
        return [self._to_dto(e) for e in entries]

    async def get_logs_by_level(self, level: str) -> list[ActivityLogEntryDTO]:
        """Get logs by level."""
        log_level = LogLevel[level.upper()]
        entries = await self.repository.get_by_level(log_level)
        return [self._to_dto(e) for e in entries]

    async def get_logs_by_category(self, category: str) -> list[ActivityLogEntryDTO]:
        """Get logs by category."""
        log_category = LogCategory[category.upper()]
        entries = await self.repository.get_by_category(log_category)
        return [self._to_dto(e) for e in entries]

    def _to_dto(self, entry) -> ActivityLogEntryDTO:
        return ActivityLogEntryDTO(
            log_id=str(entry.log_id),
            timestamp=entry.timestamp.isoformat(),
            level=LogLevelDTO(entry.level.name.lower()),
            category=LogCategoryDTO(entry.category.name.lower()),
            message=entry.message,
            source=entry.source,
            execution_id=str(entry.execution_id) if entry.execution_id else None,
            details=dict(entry.details),
            correlation_id=entry.correlation_id,
        )
