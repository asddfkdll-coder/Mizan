"""Value Objects - Immutable domain values."""
from .operation_id import OperationId
from .window_id import WindowId
from .process_id import ProcessId
from .execution_id import ExecutionId
from .screen_region import ScreenRegion
from .coordinates import Coordinates
from .application_path import ApplicationPath

__all__ = [
    "OperationId",
    "WindowId",
    "ProcessId",
    "ExecutionId",
    "ScreenRegion",
    "Coordinates",
    "ApplicationPath",
]
