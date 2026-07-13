"""In-memory repository implementations."""
from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from datetime import datetime
from typing import Optional

from src.domain.entities.activity_log_entry import (
    ActivityLogEntry,
    LogLevel,
    LogCategory,
)
from src.domain.entities.execution import Execution
from src.domain.entities.managed_application import ManagedApplication
from src.domain.entities.safety_rule import SafetyRule
from src.domain.entities.window import Window
from src.domain.repositories.execution_repository import ExecutionRepository
from src.domain.repositories.window_repository import WindowRepository
from src.domain.repositories.application_repository import ApplicationRepository
from src.domain.repositories.activity_log_repository import ActivityLogRepository
from src.domain.repositories.safety_rule_repository import SafetyRuleRepository
from src.domain.value_objects import ExecutionId, WindowId


@dataclass(slots=True)
class InMemoryExecutionRepository(ExecutionRepository):
    """In-memory execution repository."""

    _storage: dict[str, Execution] = field(default_factory=dict)
    _lock: asyncio.Lock = field(default_factory=asyncio.Lock)

    async def save(self, execution: Execution) -> None:
        async with self._lock:
            self._storage[str(execution.execution_id)] = execution

    async def get_by_id(self, execution_id: ExecutionId) -> Optional[Execution]:
        async with self._lock:
            return self._storage.get(str(execution_id))

    async def get_active(self) -> list[Execution]:
        async with self._lock:
            return [
                e for e in self._storage.values()
                if e.status in (e.status.RUNNING, e.status.PENDING)
            ]

    async def delete(self, execution_id: ExecutionId) -> None:
        async with self._lock:
            self._storage.pop(str(execution_id), None)


@dataclass(slots=True)
class InMemoryWindowRepository(WindowRepository):
    """In-memory window repository."""

    _storage: dict[str, Window] = field(default_factory=dict)
    _lock: asyncio.Lock = field(default_factory=asyncio.Lock)

    async def save(self, window: Window) -> None:
        async with self._lock:
            self._storage[str(window.window_id)] = window

    async def get_by_id(self, window_id: WindowId) -> Optional[Window]:
        async with self._lock:
            return self._storage.get(str(window_id))

    async def get_all(self) -> list[Window]:
        async with self._lock:
            return list(self._storage.values())

    async def delete(self, window_id: WindowId) -> None:
        async with self._lock:
            self._storage.pop(str(window_id), None)


@dataclass(slots=True)
class InMemoryApplicationRepository(ApplicationRepository):
    """In-memory application repository."""

    _storage: dict[str, ManagedApplication] = field(default_factory=dict)
    _lock: asyncio.Lock = field(default_factory=asyncio.Lock)

    async def save(self, application: ManagedApplication) -> None:
        async with self._lock:
            self._storage[application.name] = application

    async def get_by_name(self, name: str) -> Optional[ManagedApplication]:
        async with self._lock:
            return self._storage.get(name)

    async def get_all(self) -> list[ManagedApplication]:
        async with self._lock:
            return list(self._storage.values())

    async def delete(self, name: str) -> None:
        async with self._lock:
            self._storage.pop(name, None)


@dataclass(slots=True)
class InMemoryActivityLogRepository(ActivityLogRepository):
    """In-memory activity log repository."""

    _storage: list[ActivityLogEntry] = field(default_factory=list)
    _lock: asyncio.Lock = field(default_factory=asyncio.Lock)

    async def save(self, entry: ActivityLogEntry) -> None:
        async with self._lock:
            self._storage.append(entry)

    async def get_by_time_range(
        self,
        start: datetime,
        end: datetime,
    ) -> list[ActivityLogEntry]:
        async with self._lock:
            return [
                e for e in self._storage
                if start <= e.timestamp <= end
            ]

    async def get_by_level(self, level: LogLevel) -> list[ActivityLogEntry]:
        async with self._lock:
            return [e for e in self._storage if e.level == level]

    async def get_by_category(self, category: LogCategory) -> list[ActivityLogEntry]:
        async with self._lock:
            return [e for e in self._storage if e.category == category]


@dataclass(slots=True)
class InMemorySafetyRuleRepository(SafetyRuleRepository):
    """In-memory safety rule repository."""

    _storage: dict[str, SafetyRule] = field(default_factory=dict)
    _lock: asyncio.Lock = field(default_factory=asyncio.Lock)

    async def save(self, rule: SafetyRule) -> None:
        async with self._lock:
            self._storage[rule.rule_id] = rule

    async def get_by_id(self, rule_id: str) -> Optional[SafetyRule]:
        async with self._lock:
            return self._storage.get(rule_id)

    async def get_active(self) -> list[SafetyRule]:
        async with self._lock:
            return [r for r in self._storage.values() if r.is_active]

    async def delete(self, rule_id: str) -> None:
        async with self._lock:
            self._storage.pop(rule_id, None)
