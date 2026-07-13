"""Integration tests for Mizan Computer Engine."""
import pytest

from src.infrastructure.persistence.in_memory_repositories import (
    InMemoryExecutionRepository,
    InMemoryApplicationRepository,
    InMemoryWindowRepository,
    InMemoryActivityLogRepository,
    InMemorySafetyRuleRepository,
)
from src.infrastructure.event_bus.event_bus import InMemoryEventBus
from src.infrastructure.logging.activity_logger import ActivityLogger
from src.infrastructure.application_management.application_manager import ApplicationManager
from src.infrastructure.execution.execution_engine import ExecutionEngine
from src.infrastructure.queue.execution_queue import ExecutionQueue
from src.infrastructure.safety.safety_layer import SafetyLayer
from src.infrastructure.config.settings import Settings

from src.application.use_cases.manage_applications import ManageApplicationsUseCase
from src.application.use_cases.execute_workflow import ExecuteWorkflowUseCase
from src.application.use_cases.validate_safety import ValidateSafetyUseCase
from src.domain.entities.execution import Execution, ExecutionPriority
from src.domain.entities.execution_step import ExecutionStep, StepType
from src.domain.value_objects import ExecutionId


class TestApplicationWorkflowIntegration:
    """Integration tests for complete application workflows."""

    @pytest.fixture
    async def deps(self):
        """Create dependency graph."""
        return {
            "exec_repo": InMemoryExecutionRepository(),
            "app_repo": InMemoryApplicationRepository(),
            "win_repo": InMemoryWindowRepository(),
            "log_repo": InMemoryActivityLogRepository(),
            "safety_repo": InMemorySafetyRuleRepository(),
            "event_bus": InMemoryEventBus(),
            "logger": ActivityLogger(),
        }

    @pytest.mark.asyncio
    async def test_full_execution_workflow(self, deps):
        """Test complete execution lifecycle."""
        # Arrange
        app_mgr = ApplicationManager(logger=deps["logger"])
        exec_engine = ExecutionEngine(
            event_bus=deps["event_bus"],
            logger=deps["logger"],
        )
        queue = ExecutionQueue(
            repository=deps["exec_repo"],
            max_size=10,
        )
        safety = SafetyLayer()

        app_use_case = ManageApplicationsUseCase(
            repository=deps["app_repo"],
            manager=app_mgr,
            logger=deps["logger"],
        )
        exec_use_case = ExecuteWorkflowUseCase(
            repository=deps["exec_repo"],
            engine=exec_engine,
            logger=deps["logger"],
        )
        safety_use_case = ValidateSafetyUseCase(
            safety_layer=safety,
            logger=deps["logger"],
        )

        # Act - Register application
        app_result = await app_use_case.register(
            name="notepad",
            executable_path="C:\\Windows\\notepad.exe",
        )
        assert app_result.name == "notepad"

        # Act - Validate safety
        validation = await safety_use_case.validate_action("type hello")
        assert validation["safe"] is True

        # Act - Create and run execution
        exec_result = await exec_use_case.create_execution(
            name="test-workflow",
            description="Test workflow",
        )
        assert exec_result.status == "pending"

    @pytest.mark.asyncio
    async def test_event_propagation(self, deps):
        """Test events propagate correctly."""
        events_received = []

        async def handler(event):
            events_received.append(event)

        deps["event_bus"].subscribe("execution.completed", handler)

        # Create and complete execution
        execution = Execution(
            execution_id=ExecutionId("test-1"),
            name="test",
            description="Test",
        )
        event = execution.complete()
        await deps["event_bus"].publish("execution.completed", event)

        # Small delay for async processing
        import asyncio
        await asyncio.sleep(0.1)

        assert len(events_received) == 1

    @pytest.mark.asyncio
    async def test_queue_priority_handling(self, deps):
        """Test queue handles priorities correctly."""
        queue = ExecutionQueue(
            repository=deps["exec_repo"],
            max_size=10,
        )

        # Create executions with different priorities
        for i, (eid, priority) in enumerate([
            ("exec-low", "low"),
            ("exec-critical", "critical"),
            ("exec-normal", "normal"),
        ]):
            execution = Execution(
                execution_id=ExecutionId(eid),
                name=f"test-{i}",
                description=f"Test {i}",
            )
            await deps["exec_repo"].save(execution)
            await queue.enqueue(eid, priority)

        # Dequeue - critical should come first
        item1 = await queue.dequeue()
        item2 = await queue.dequeue()
        item3 = await queue.dequeue()

        assert str(item1.execution.execution_id) == "exec-critical"
        assert str(item2.execution.execution_id) == "exec-normal"
        assert str(item3.execution.execution_id) == "exec-low"

    @pytest.mark.asyncio
    async def test_safety_blocks_dangerous_execution(self, deps):
        """Test that safety layer blocks dangerous operations."""
        safety = SafetyLayer()
        safety_use_case = ValidateSafetyUseCase(
            safety_layer=safety,
            logger=deps["logger"],
        )

        result = await safety_use_case.validate_action("format C:")
        assert result["safe"] is False
        assert len(result["reasons"]) > 0

    @pytest.mark.asyncio
    async def test_multiple_applications(self, deps):
        """Test managing multiple applications."""
        app_mgr = ApplicationManager(logger=deps["logger"])
        use_case = ManageApplicationsUseCase(
            repository=deps["app_repo"],
            manager=app_mgr,
            logger=deps["logger"],
        )

        # Register multiple apps
        apps = [
            ("calc", "C:\\Windows\\System32\\calc.exe"),
            ("notepad", "C:\\Windows\\notepad.exe"),
        ]
        for name, path in apps:
            await use_case.register(name, path)

        # List all
        result = await use_case.list_all()
        assert len(result) == 2
