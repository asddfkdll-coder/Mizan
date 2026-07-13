"""Regression tests - ensure backward compatibility."""
import pytest

from src.domain.value_objects import (
    OperationId,
    WindowId,
    ExecutionId,
    ProcessId,
)
from src.domain.entities.execution import Execution, ExecutionStatus
from src.domain.entities.execution_step import ExecutionStep, StepType
from src.domain.entities.managed_application import ManagedApplication, ApplicationState
from src.domain.entities.window import Window, WindowState
from src.infrastructure.persistence.in_memory_repositories import (
    InMemoryExecutionRepository,
    InMemoryApplicationRepository,
    InMemoryWindowRepository,
)
from src.infrastructure.safety.safety_layer import SafetyLayer
from src.domain.value_objects import ApplicationPath


class TestBackwardCompatibility:
    """Ensure backward compatibility with previous phases."""

    @pytest.mark.asyncio
    async def test_execution_repository_interface(self):
        """Test execution repository maintains compatible interface."""
        repo = InMemoryExecutionRepository()
        execution = Execution(
            execution_id=ExecutionId("compat-test"),
            name="compat",
            description="Compatibility test",
        )
        await repo.save(execution)
        result = await repo.get_by_id(ExecutionId("compat-test"))
        assert result is not None
        assert result.name == "compat"

    @pytest.mark.asyncio
    async def test_application_repository_interface(self):
        """Test application repository maintains compatible interface."""
        repo = InMemoryApplicationRepository()
        app = ManagedApplication(
            name="compat-app",
            executable_path=ApplicationPath("/test"),
        )
        await repo.save(app)
        result = await repo.get_by_name("compat-app")
        assert result is not None

    @pytest.mark.asyncio
    async def test_window_repository_interface(self):
        """Test window repository maintains compatible interface."""
        repo = InMemoryWindowRepository()
        window = Window(
            window_id=WindowId("compat-win"),
            title="Compat",
            process_name="test.exe",
        )
        await repo.save(window)
        result = await repo.get_by_id(WindowId("compat-win"))
        assert result is not None

    def test_safety_layer_defaults(self):
        """Test safety layer has expected default rules."""
        safety = SafetyLayer()
        rules = safety.get_active_rules()

        # Should have default rules
        assert len(rules) >= 7

        # Should block dangerous operations
        assert not safety.is_safe("format C:")
        assert not safety.is_safe("regedit")
        assert not safety.is_safe("shutdown")

        # Should allow safe operations
        assert safety.is_safe("click 100 200")
        assert safety.is_safe("type hello world")

    def test_value_object_immutability(self):
        """Test value objects remain immutable."""
        op_id = OperationId("test")
        with pytest.raises(AttributeError):
            op_id.value = "modified"

    def test_execution_state_transitions(self):
        """Test execution state transitions are valid."""
        execution = Execution(
            execution_id=ExecutionId("test"),
            name="test",
            description="Test",
        )

        # Pending -> Running -> Completed
        assert execution.status == ExecutionStatus.PENDING
        execution.start()
        assert execution.status == ExecutionStatus.RUNNING
        execution.complete()
        assert execution.status == ExecutionStatus.COMPLETED

    def test_application_state_transitions(self):
        """Test application state transitions are valid."""
        app = ManagedApplication(
            name="test",
            executable_path=ApplicationPath("/test"),
        )

        assert app.state == ApplicationState.STOPPED
        app.start()
        assert app.state == ApplicationState.STARTING

    def test_window_state_transitions(self):
        """Test window state transitions are valid."""
        window = Window(
            window_id=WindowId("test"),
            title="Test",
            process_name="test.exe",
        )

        assert window.state == WindowState.NORMAL
        assert window.is_visible()

        window.minimize()
        assert window.state == WindowState.MINIMIZED
        assert not window.is_visible()

        window.restore()
        assert window.state == WindowState.NORMAL
        assert window.is_visible()

    def test_no_circular_dependencies(self):
        """Test no circular imports between modules."""
        # These imports should succeed without circular dependency errors
        from src.domain.entities import managed_application
        from src.domain.entities import window
        from src.domain.entities import execution
        from src.domain.entities import execution_step
        from src.infrastructure.safety import safety_layer
        from src.infrastructure.queue import execution_queue
        from src.infrastructure.execution import execution_engine

        assert True  # If we get here, no circular imports
