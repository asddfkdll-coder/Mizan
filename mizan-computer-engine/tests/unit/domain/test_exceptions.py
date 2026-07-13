"""Unit tests for domain exceptions."""
import pytest

from src.domain.exceptions.execution_exceptions import (
    ExecutionNotFoundError,
    ExecutionAlreadyRunningError,
    StepExecutionError,
)
from src.domain.exceptions.safety_exceptions import DangerousOperationError
from src.domain.exceptions.queue_exceptions import QueueFullError, DependencyCycleError
from src.domain.exceptions.application_exceptions import ApplicationLaunchError


class TestExecutionExceptions:
    def test_not_found(self):
        err = ExecutionNotFoundError("exec-123")
        assert "exec-123" in str(err)

    def test_already_running(self):
        err = ExecutionAlreadyRunningError("exec-123")
        assert "already running" in str(err)

    def test_step_error(self):
        err = StepExecutionError(5, "Timeout")
        assert "Step 5" in str(err)
        assert "Timeout" in str(err)


class TestSafetyExceptions:
    def test_dangerous_operation(self):
        err = DangerousOperationError("rm -rf /", "Too dangerous")
        assert "rm -rf /" in str(err)
        assert "Too dangerous" in str(err)


class TestQueueExceptions:
    def test_queue_full(self):
        err = QueueFullError(100)
        assert "100" in str(err)

    def test_dependency_cycle(self):
        err = DependencyCycleError("A -> B -> A")
        assert "Circular dependency" in str(err)


class TestApplicationExceptions:
    def test_launch_error(self):
        err = ApplicationLaunchError("myapp", "File not found")
        assert "myapp" in str(err)
        assert "File not found" in str(err)
