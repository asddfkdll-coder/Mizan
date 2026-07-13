"""Domain exceptions - business rule violations."""
from .execution_exceptions import (
    ExecutionError,
    ExecutionNotFoundError,
    ExecutionAlreadyRunningError,
    ExecutionCancelledError,
    StepExecutionError,
    StepRetryExhaustedError,
)
from .safety_exceptions import (
    SafetyViolationError,
    DangerousOperationError,
    UnauthorizedOperationError,
)
from .queue_exceptions import (
    QueueError,
    QueueFullError,
    QueueItemNotFoundError,
    DependencyCycleError,
)
from .application_exceptions import (
    ApplicationError,
    ApplicationLaunchError,
    ApplicationNotFoundError,
)

__all__ = [
    "ExecutionError",
    "ExecutionNotFoundError",
    "ExecutionAlreadyRunningError",
    "ExecutionCancelledError",
    "StepExecutionError",
    "StepRetryExhaustedError",
    "SafetyViolationError",
    "DangerousOperationError",
    "UnauthorizedOperationError",
    "QueueError",
    "QueueFullError",
    "QueueItemNotFoundError",
    "DependencyCycleError",
    "ApplicationError",
    "ApplicationLaunchError",
    "ApplicationNotFoundError",
]
