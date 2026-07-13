"""Execution-related exceptions."""
from __future__ import annotations


class ExecutionError(Exception):
    """Base execution error."""
    pass


class ExecutionNotFoundError(ExecutionError):
    """Execution not found."""
    def __init__(self, execution_id: str) -> None:
        super().__init__(f"Execution '{execution_id}' not found")


class ExecutionAlreadyRunningError(ExecutionError):
    """Execution is already running."""
    def __init__(self, execution_id: str) -> None:
        super().__init__(f"Execution '{execution_id}' is already running")


class ExecutionCancelledError(ExecutionError):
    """Execution was cancelled."""
    def __init__(self, execution_id: str) -> None:
        super().__init__(f"Execution '{execution_id}' was cancelled")


class StepExecutionError(ExecutionError):
    """Step execution failed."""
    def __init__(self, step_number: int, error: str) -> None:
        super().__init__(f"Step {step_number} failed: {error}")


class StepRetryExhaustedError(ExecutionError):
    """Step retry limit exhausted."""
    def __init__(self, step_number: int, max_retries: int) -> None:
        super().__init__(f"Step {step_number} exhausted all {max_retries} retries")
