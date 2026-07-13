"""Unit tests for execution queue."""
import pytest

from src.infrastructure.queue.execution_queue import ExecutionQueue
from src.domain.entities.execution import Execution, ExecutionStatus, ExecutionPriority
from src.domain.entities.queue_item import QueueStatus
from src.domain.exceptions.queue_exceptions import QueueFullError
from src.domain.value_objects import ExecutionId, OperationId
from src.infrastructure.persistence.in_memory_repositories import InMemoryExecutionRepository


class TestExecutionQueue:
    @pytest.fixture
    async def queue(self):
        repo = InMemoryExecutionRepository()
        # Pre-populate with an execution
        execution = Execution(
            execution_id=ExecutionId("exec-1"),
            name="test",
            description="Test",
        )
        await repo.save(execution)
        return ExecutionQueue(repository=repo, max_size=10)

    @pytest.mark.asyncio
    async def test_enqueue(self):
        repo = InMemoryExecutionRepository()
        execution = Execution(
            execution_id=ExecutionId("exec-1"),
            name="test",
            description="Test",
        )
        await repo.save(execution)
        queue = ExecutionQueue(repository=repo, max_size=10)

        item = await queue.enqueue("exec-1", "normal")
        assert item is not None
        assert item.status == QueueStatus.WAITING

    @pytest.mark.asyncio
    async def test_enqueue_full(self):
        repo = InMemoryExecutionRepository()
        queue = ExecutionQueue(repository=repo, max_size=1)

        execution = Execution(
            execution_id=ExecutionId("exec-1"),
            name="test",
            description="Test",
        )
        await repo.save(execution)
        await queue.enqueue("exec-1", "normal")

        execution2 = Execution(
            execution_id=ExecutionId("exec-2"),
            name="test2",
            description="Test2",
        )
        await repo.save(execution2)

        with pytest.raises(QueueFullError):
            await queue.enqueue("exec-2", "normal")

    @pytest.mark.asyncio
    async def test_dequeue(self):
        repo = InMemoryExecutionRepository()
        execution = Execution(
            execution_id=ExecutionId("exec-1"),
            name="test",
            description="Test",
        )
        await repo.save(execution)
        queue = ExecutionQueue(repository=repo, max_size=10)

        await queue.enqueue("exec-1", "normal")
        item = await queue.dequeue()

        assert item is not None
        assert item.status == QueueStatus.PROCESSING

    @pytest.mark.asyncio
    async def test_dequeue_empty(self):
        repo = InMemoryExecutionRepository()
        queue = ExecutionQueue(repository=repo, max_size=10)
        item = await queue.dequeue()
        assert item is None

    @pytest.mark.asyncio
    async def test_cancel(self):
        repo = InMemoryExecutionRepository()
        execution = Execution(
            execution_id=ExecutionId("exec-1"),
            name="test",
            description="Test",
        )
        await repo.save(execution)
        queue = ExecutionQueue(repository=repo, max_size=10)

        item = await queue.enqueue("exec-1", "normal")
        await queue.cancel(str(item.queue_id))

        status = await queue.get_queue_status()
        assert status["waiting"] == 0

    @pytest.mark.asyncio
    async def test_priority_order(self):
        repo = InMemoryExecutionRepository()

        # Create executions
        for i, priority in enumerate(["normal", "critical", "low"], 1):
            execution = Execution(
                execution_id=ExecutionId(f"exec-{i}"),
                name=f"test-{i}",
                description=f"Test {i}",
            )
            await repo.save(execution)

        queue = ExecutionQueue(repository=repo, max_size=10)

        await queue.enqueue("exec-1", "normal")
        await queue.enqueue("exec-2", "critical")
        await queue.enqueue("exec-3", "low")

        # Critical should come first (lower priority value)
        item = await queue.dequeue()
        assert str(item.execution.execution_id) == "exec-2"

    @pytest.mark.asyncio
    async def test_complete_and_fail(self):
        repo = InMemoryExecutionRepository()
        execution = Execution(
            execution_id=ExecutionId("exec-1"),
            name="test",
            description="Test",
        )
        await repo.save(execution)
        queue = ExecutionQueue(repository=repo, max_size=10)

        item = await queue.enqueue("exec-1", "normal")
        item = await queue.dequeue()
        queue_id = str(item.queue_id)

        await queue.complete(queue_id)
        status = await queue.get_queue_status()
        assert status["processing"] == 0
