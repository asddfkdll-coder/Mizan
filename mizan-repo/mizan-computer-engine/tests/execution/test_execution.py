"""Execution tests - test execution engine behavior."""
import pytest

from src.infrastructure.execution.execution_engine import ExecutionEngine
from src.infrastructure.event_bus.event_bus import InMemoryEventBus
from src.infrastructure.logging.activity_logger import ActivityLogger
from src.domain.entities.execution import Execution, ExecutionStatus
from src.domain.entities.execution_step import ExecutionStep, StepType, StepStatus
from src.domain.value_objects import ExecutionId


class TestExecutionEngine:
    """Tests for the execution engine."""

    @pytest.fixture
    def engine(self):
        return ExecutionEngine(
            event_bus=InMemoryEventBus(),
            logger=ActivityLogger(),
        )

    @pytest.mark.asyncio
    async def test_run_execution_with_steps(self, engine):
        """Test running an execution with multiple steps."""
        execution = Execution(
            execution_id=ExecutionId("test-1"),
            name="test",
            description="Test execution",
        )
        # Add wait steps (safe to test)
        execution.add_step(ExecutionStep(
            step_number=1,
            step_type=StepType.WAIT,
            description="Wait 100ms",
            parameters={"duration_ms": 100},
        ))
        execution.add_step(ExecutionStep(
            step_number=2,
            step_type=StepType.WAIT,
            description="Wait 50ms",
            parameters={"duration_ms": 50},
        ))

        await engine.run(execution)

        assert execution.status == ExecutionStatus.COMPLETED
        assert all(s.status == StepStatus.COMPLETED for s in execution.steps)

    @pytest.mark.asyncio
    async def test_cancel_execution(self, engine):
        """Test cancelling a running execution."""
        execution = Execution(
            execution_id=ExecutionId("test-cancel"),
            name="test-cancel",
            description="Test cancellation",
        )
        execution.add_step(ExecutionStep(
            step_number=1,
            step_type=StepType.WAIT,
            description="Wait 5 seconds",
            parameters={"duration_ms": 5000},
        ))

        # Start execution in background
        import asyncio
        task = asyncio.create_task(engine.run(execution))

        # Cancel immediately
        await engine.cancel("test-cancel")
        await asyncio.sleep(0.2)

        assert execution.status == ExecutionStatus.CANCELLED

    @pytest.mark.asyncio
    async def test_step_retry(self, engine):
        """Test step retry mechanism."""
        execution = Execution(
            execution_id=ExecutionId("test-retry"),
            name="test-retry",
            description="Test retry",
        )
        # Step with invalid parameters to trigger failure
        step = ExecutionStep(
            step_number=1,
            step_type=StepType.CLICK,
            description="Invalid click",
            parameters={},  # Missing required x, y
            max_retries=2,
        )
        execution.add_step(step)

        await engine.run(execution)

        assert execution.status == ExecutionStatus.FAILED
        assert step.retry_count == 2

    @pytest.mark.asyncio
    async def test_pause_resume_execution(self, engine):
        """Test pausing and resuming execution."""
        execution = Execution(
            execution_id=ExecutionId("test-pause"),
            name="test-pause",
            description="Test pause",
        )
        execution.add_step(ExecutionStep(
            step_number=1,
            step_type=StepType.WAIT,
            description="Wait",
            parameters={"duration_ms": 200},
        ))

        import asyncio

        # Start in background
        task = asyncio.create_task(engine.run(execution))
        execution.start()

        # Pause
        await engine.pause("test-pause")
        await asyncio.sleep(0.1)
        assert execution.status == ExecutionStatus.PAUSED

        # Resume
        await engine.resume("test-pause")
        await asyncio.sleep(0.3)

        assert execution.status in (ExecutionStatus.COMPLETED, ExecutionStatus.RUNNING)

    @pytest.mark.asyncio
    async def test_progress_tracking(self, engine):
        """Test execution progress tracking."""
        execution = Execution(
            execution_id=ExecutionId("test-progress"),
            name="test-progress",
            description="Test progress",
        )
        for i in range(4):
            execution.add_step(ExecutionStep(
                step_number=i + 1,
                step_type=StepType.WAIT,
                description=f"Wait {i}",
                parameters={"duration_ms": 50},
            ))

        await engine.run(execution)

        assert execution.progress_percentage == 100.0
        assert execution.duration_ms is not None
        assert execution.duration_ms > 0
