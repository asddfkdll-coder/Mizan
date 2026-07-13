"""Manage queue use case."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from src.application.dto.queue_dto import QueueItemDTO, QueueStatusDTO
from src.domain.exceptions.queue_exceptions import QueueFullError, QueueItemNotFoundError
from src.infrastructure.queue.execution_queue import ExecutionQueue
from src.infrastructure.logging.activity_logger import ActivityLogger


@dataclass(slots=True)
class ManageQueueUseCase:
    """Use case for managing the execution queue."""

    queue: ExecutionQueue
    logger: ActivityLogger

    async def enqueue(self, execution_id: str, priority: str = "normal") -> QueueItemDTO:
        """Add an execution to the queue."""
        try:
            item = await self.queue.enqueue(execution_id, priority)
            await self.logger.log_queue_item_added(execution_id)
            return QueueItemDTO(
                queue_id=str(item.queue_id),
                execution={"id": execution_id},
                status=QueueStatusDTO(item.status.name.lower()),
                priority=priority,
            )
        except QueueFullError:
            raise

    async def dequeue(self) -> Optional[QueueItemDTO]:
        """Get next item from queue."""
        item = await self.queue.dequeue()
        if not item:
            return None
        return QueueItemDTO(
            queue_id=str(item.queue_id),
            execution={"id": str(item.execution.execution_id)},
            status=QueueStatusDTO(item.status.name.lower()),
            priority=item.priority.name.lower(),
        )

    async def cancel_item(self, queue_id: str) -> None:
        """Cancel a queued item."""
        await self.queue.cancel(queue_id)
        await self.logger.log_queue_item_cancelled(queue_id)

    async def get_queue_status(self) -> dict:
        """Get queue status."""
        return {
            "size": await self.queue.size(),
            "waiting": await self.queue.waiting_count(),
            "processing": await self.queue.processing_count(),
            "max_size": self.queue.max_size,
        }

    async def list_items(self) -> list[QueueItemDTO]:
        """List all queue items."""
        items = await self.queue.list_all()
        return [
            QueueItemDTO(
                queue_id=str(item.queue_id),
                execution={"id": str(item.execution.execution_id)},
                status=QueueStatusDTO(item.status.name.lower()),
                priority=item.priority.name.lower(),
                dependencies=[str(d) for d in item.dependencies],
            )
            for item in items
        ]
