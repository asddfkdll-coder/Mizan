"""Application-related exceptions."""
from __future__ import annotations


class ApplicationError(Exception):
    """Base application error."""
    pass


class ApplicationLaunchError(ApplicationError):
    """Failed to launch application."""
    def __init__(self, app_name: str, reason: str) -> None:
        super().__init__(f"Failed to launch '{app_name}': {reason}")


class ApplicationNotFoundError(ApplicationError):
    """Application not found."""
    def __init__(self, app_name: str) -> None:
        super().__init__(f"Application '{app_name}' not found")
