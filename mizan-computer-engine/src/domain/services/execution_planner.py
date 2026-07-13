"""Execution planning service."""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any

from src.domain.entities.execution import Execution, ExecutionPriority
from src.domain.entities.execution_step import ExecutionStep, StepType


class ExecutionPlanner(ABC):
    """Plans and builds execution workflows."""

    @abstractmethod
    def create_execution(
        self,
        name: str,
        description: str,
        priority: ExecutionPriority = ExecutionPriority.NORMAL,
    ) -> Execution:
        """Create a new execution."""
        pass

    @abstractmethod
    def add_click_step(
        self,
        execution: Execution,
        description: str,
        x: int,
        y: int,
    ) -> ExecutionStep:
        """Add a click step."""
        pass

    @abstractmethod
    def add_type_step(
        self,
        execution: Execution,
        description: str,
        text: str,
    ) -> ExecutionStep:
        """Add a type step."""
        pass

    @abstractmethod
    def add_wait_step(
        self,
        execution: Execution,
        description: str,
        duration_ms: int,
    ) -> ExecutionStep:
        """Add a wait step."""
        pass

    @abstractmethod
    def add_launch_step(
        self,
        execution: Execution,
        description: str,
        application_path: str,
        arguments: list[str] | None = None,
    ) -> ExecutionStep:
        """Add a launch step."""
        pass

    @abstractmethod
    def add_close_step(
        self,
        execution: Execution,
        description: str,
        process_name: str,
    ) -> ExecutionStep:
        """Add a close step."""
        pass

    @abstractmethod
    def add_focus_step(
        self,
        execution: Execution,
        description: str,
        window_title: str,
    ) -> ExecutionStep:
        """Add a focus step."""
        pass

    @abstractmethod
    def add_hotkey_step(
        self,
        execution: Execution,
        description: str,
        keys: list[str],
    ) -> ExecutionStep:
        """Add a hotkey step."""
        pass
