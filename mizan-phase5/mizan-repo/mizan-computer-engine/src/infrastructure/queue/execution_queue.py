"""Execution Queue - organizes and prioritizes all operations."""
from __future__ import annotations

import asyncio
import heapq
from collections import deque
from dataclasses import dataclass, field
from datetime import datetime
from typing import Optional

from src.domain.entities.execution import Execution, ExecutionPriority
from src.domain.entities.queue_item import QueueItem, QueueStatus
from src.domain.exceptions.queue_exceptions import (
    QueueFullError,
    QueueItemNotFoundError,
)
from src.domain.repositories.execution_repository import ExecutionRepository
from src.domain.value_objects import OperationId
from src.infrastructure.config.settings import get_settings


@dataclass(slots=True)
class ExecutionQueue:
    """Priority queue for managing execution order."""

    repository: ExecutionRepository
    max_size: int = 100

    def __post_init__(self) -> None:
        self._queue: list[tuple[int, int, QueueItem]] = []
        self._items: dict[str, QueueItem] = {}
        self._processing: dict[str, QueueItem] = {}
        self._completed: deque[QueueItem] = deque(maxlen=1000)
        self._counter = 0
        self._lock = asyncio.Lock()
        self._settings = get_settings()

    async def enqueue(
        self,
        execution_id: str,
        priority: str = "normal",
    ) -> QueueItem:
        """Add an execution to the queue.

        Args:
            execution_id: The execution ID
            priority: Priority level

        Returns:
            The created queue item

        Raises:
            QueueFullError: If queue is at capacity
        """
        async with self._lock:
            if len(self._queue) >= self.max_size:
                raise QueueFullError(self.max_size)

            execution = await self.repository.get_by_id(OperationId(execution_id))
            if not execution:
                raise QueueItemNotFoundError(execution_id)

            priority_enum = ExecutionPriority[priority.upper()]
            execution.priority = priority_enum

            item = QueueItem(
                queue_id=OperationId(),
                execution=execution,
            )

            # Lower priority number = higher priority
            heapq.heappush(
                self._queue,
                (priority_enum.value, self._counter, item),
            )
            self._counter += 1
            self._items[str(item.queue_id)] = item

            return item

    async def dequeue(self) -> Optional[QueueItem]:
        """Get the next item from the queue.

        Returns:
            The next queue item, or None if queue is empty
        """
        async with self._lock:
            while self._queue:
                _, _, item = heapq.heappop(self._queue)
                item_id = str(item.queue_id)

                if item_id in self._items:
                    item.status = QueueStatus.PROCESSING
                    item.started_at = datetime.utcnow()
                    self._processing[item_id] = item
                    del self._items[item_id]
                    return item

            return None

    async def complete(self, queue_id: str) -> None:
        """Mark a queue item as completed."""
        async with self._lock:
            if queue_id in self._processing:
                item = self._processing.pop(queue_id)
                item.status = QueueStatus.COMPLETED
                item.completed_at = datetime.utcnow()
                self._completed.append(item)

    async def fail(self, queue_id: str) -> None:
        """Mark a queue item as failed."""
        async with self._lock:
            if queue_id in self._processing:
                item = self._processing.pop(queue_id)
                item.status = QueueStatus.FAILED
                item.completed_at = datetime.utcnow()
                self._completed.append(item)

    async def cancel(self, queue_id: str) -> None:
        """Cancel a queued item."""
        async with self._lock:
            if queue_id in self._items:
                item = self._items.pop(queue_id)
                item.status = QueueStatus.CANCELLED
                item.completed_at = datetime.utcnow()
                self._completed.append(item)
                # Remove from heap
                self._queue = [
                    (p, c, i) for p, c, i in self._queue
                    if str(i.queue_id) != queue_id
                ]
                heapq.heapify(self._queue)
            elif queue_id in self._processing:
                item = self._processing.pop(queue_id)
                item.status = QueueStatus.CANCELLED
                item.completed_at = datetime.utcnow()
                self._completed.append(item)

    async def size(self) -> int:
        """Get total queue size."""
        async with self._lock:
            return len(self._queue) + len(self._processing)

    async def waiting_count(self) -> int:
        """Get number of waiting items."""
        async with self._lock:
            return len(self._queue)

    async def processing_count(self) -> int:
        """Get number of processing items."""
        async with self._lock:
            return len(self._processing)

    async def list_all(self) -> list[QueueItem]:
        """List all queue items."""
        async with self._lock:
            items = []
            items.extend(self._items.values())
            items.extend(self._processing.values())
            items.extend(self._completed)
            return items

    async def clear(self) -> None:
        """Clear all queue items."""
        async with self._lock:
            self._queue.clear()
            self._items.clear()
            self._processing.clear()
            self._completed.clear()
            self._counter = 0
