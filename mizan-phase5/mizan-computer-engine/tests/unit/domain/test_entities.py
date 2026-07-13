"""Unit tests for domain entities."""
import pytest
from datetime import datetime

from src.domain.entities.managed_application import (
    ManagedApplication,
    ApplicationState,
    ApplicationAlreadyRunningError,
    ApplicationNotRunningError,
)
from src.domain.entities.window import Window, WindowState
from src.domain.entities.execution_step import ExecutionStep, StepType, StepStatus
from src.domain.entities.execution import Execution, ExecutionStatus
from src.domain.entities.safety_rule import SafetyRule, RuleCategory, RuleSeverity
from src.domain.value_objects import (
    WindowId,
    ExecutionId,
    ApplicationPath,
    OperationId,
)


class TestManagedApplication:
    def test_create(self):
        app = ManagedApplication(
            name="test-app",
            executable_path=ApplicationPath("/test/app"),
        )
        assert app.name == "test-app"
        assert app.state == ApplicationState.STOPPED
        assert not app.is_running()

    def test_start(self):
        app = ManagedApplication(
            name="test-app",
            executable_path=ApplicationPath("/test/app"),
        )
        app.start()
        assert app.state == ApplicationState.STARTING

    def test_start_already_running(self):
        app = ManagedApplication(
            name="test-app",
            executable_path=ApplicationPath("/test/app"),
        )
        app.state = ApplicationState.RUNNING
        with pytest.raises(ApplicationAlreadyRunningError):
            app.start()

    def test_stop(self):
        app = ManagedApplication(
            name="test-app",
            executable_path=ApplicationPath("/test/app"),
        )
        app.state = ApplicationState.RUNNING
        app.stop()
        assert app.state == ApplicationState.STOPPING

    def test_stop_not_running(self):
        app = ManagedApplication(
            name="test-app",
            executable_path=ApplicationPath("/test/app"),
        )
        with pytest.raises(ApplicationNotRunningError):
            app.stop()


class TestWindow:
    def test_create(self):
        window = Window(
            window_id=WindowId(),
            title="Test Window",
            process_name="test.exe",
        )
        assert window.title == "Test Window"
        assert window.state == WindowState.NORMAL
        assert window.is_visible()

    def test_minimize(self):
        window = Window(
            window_id=WindowId(),
            title="Test",
            process_name="test.exe",
        )
        window.minimize()
        assert window.state == WindowState.MINIMIZED
        assert not window.is_visible()

    def test_activate(self):
        window = Window(
            window_id=WindowId(),
            title="Test",
            process_name="test.exe",
        )
        window.activate()
        assert window.is_active


class TestExecutionStep:
    def test_create(self):
        step = ExecutionStep(
            step_number=1,
            step_type=StepType.CLICK,
            description="Click button",
        )
        assert step.status == StepStatus.PENDING
        assert step.retry_count == 0

    def test_start(self):
        step = ExecutionStep(
            step_number=1,
            step_type=StepType.CLICK,
            description="Click button",
        )
        step.start()
        assert step.status == StepStatus.RUNNING
        assert step.start_time is not None

    def test_complete(self):
        step = ExecutionStep(
            step_number=1,
            step_type=StepType.CLICK,
            description="Click button",
        )
        step.start()
        step.complete({"clicked": True})
        assert step.status == StepStatus.COMPLETED
        assert step.result == {"clicked": True}

    def test_fail_and_retry(self):
        step = ExecutionStep(
            step_number=1,
            step_type=StepType.CLICK,
            description="Click button",
            max_retries=3,
        )
        step.start()
        step.fail("Timeout")
        assert step.status == StepStatus.FAILED
        assert step.error == "Timeout"
        assert step.can_retry()

    def test_retry_exhausted(self):
        step = ExecutionStep(
            step_number=1,
            step_type=StepType.CLICK,
            description="Click button",
            max_retries=1,
        )
        step.retry_count = 1
        assert not step.can_retry()


class TestExecution:
    def test_create(self):
        execution = Execution(
            execution_id=ExecutionId(),
            name="test-flow",
            description="Test execution",
        )
        assert execution.status == ExecutionStatus.PENDING
        assert execution.progress_percentage == 0.0

    def test_start(self):
        execution = Execution(
            execution_id=ExecutionId(),
            name="test-flow",
            description="Test execution",
        )
        event = execution.start()
        assert execution.status == ExecutionStatus.RUNNING
        assert event is not None

    def test_add_step(self):
        execution = Execution(
            execution_id=ExecutionId(),
            name="test-flow",
            description="Test execution",
        )
        step = ExecutionStep(
            step_number=1,
            step_type=StepType.CLICK,
            description="Click",
        )
        execution.add_step(step)
        assert len(execution.steps) == 1

    def test_complete(self):
        execution = Execution(
            execution_id=ExecutionId(),
            name="test-flow",
            description="Test execution",
        )
        execution.start()
        event = execution.complete()
        assert execution.status == ExecutionStatus.COMPLETED
        assert event is not None

    def test_fail(self):
        execution = Execution(
            execution_id=ExecutionId(),
            name="test-flow",
            description="Test execution",
        )
        event = execution.fail("Error occurred")
        assert execution.status == ExecutionStatus.FAILED
        assert event is not None


class TestSafetyRule:
    def test_create(self):
        rule = SafetyRule(
            rule_id="test-1",
            name="Test Rule",
            description="Test description",
            category=RuleCategory.FILE_SYSTEM,
            severity=RuleSeverity.BLOCKING,
            pattern=r"test.*pattern",
        )
        assert rule.is_active
        assert rule.matches("test pattern here")
        assert not rule.matches("no match")

    def test_matches_case_insensitive(self):
        rule = SafetyRule(
            rule_id="test-1",
            name="Test Rule",
            description="Test",
            category=RuleCategory.FILE_SYSTEM,
            severity=RuleSeverity.BLOCKING,
            pattern=r"DELETE",
        )
        assert rule.matches("delete this")
