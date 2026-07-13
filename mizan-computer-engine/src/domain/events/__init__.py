"""Domain events - immutable records of past occurrences."""
from .execution_events import (
    ExecutionStarted,
    ExecutionCompleted,
    ExecutionFailed,
    ExecutionCancelled,
    ExecutionStepStarted,
    ExecutionStepCompleted,
    ExecutionStepFailed,
)
from .application_events import (
    ApplicationLaunched,
    ApplicationClosed,
    ApplicationCrashed,
)
from .window_events import (
    WindowOpened,
    WindowClosed,
    WindowFocused,
)

__all__ = [
    "ExecutionStarted",
    "ExecutionCompleted",
    "ExecutionFailed",
    "ExecutionCancelled",
    "ExecutionStepStarted",
    "ExecutionStepCompleted",
    "ExecutionStepFailed",
    "ApplicationLaunched",
    "ApplicationClosed",
    "ApplicationCrashed",
    "WindowOpened",
    "WindowClosed",
    "WindowFocused",
]
