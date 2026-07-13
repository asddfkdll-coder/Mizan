"""Application Manager - controls program lifecycle."""
from __future__ import annotations

import asyncio
import platform
import subprocess
import time
from dataclasses import dataclass
from typing import Optional

import psutil

from src.domain.value_objects import ProcessId
from src.infrastructure.config.settings import get_settings
from src.infrastructure.logging.activity_logger import ActivityLogger


@dataclass(slots=True)
class ProcessInfo:
    """Process information."""
    pid: int
    name: str
    status: str
    memory_mb: float
    cpu_percent: float


class ApplicationManager:
    """Manages application lifecycle on the operating system."""

    def __init__(self, logger: Optional[ActivityLogger] = None) -> None:
        self._processes: dict[str, ProcessId] = {}
        self._settings = get_settings()
        self._logger = logger

    async def launch(
        self,
        executable_path: str,
        arguments: list[str] | None = None,
    ) -> ProcessId:
        """Launch an application.

        Args:
            executable_path: Path to the executable
            arguments: Command line arguments

        Returns:
            ProcessId of the launched process

        Raises:
            FileNotFoundError: If executable not found
            RuntimeError: If launch fails
        """
        args = arguments or []

        if not self._validate_path(executable_path):
            raise FileNotFoundError(f"Executable not found: {executable_path}")

        try:
            process = subprocess.Popen(
                [executable_path] + args,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                creationflags=subprocess.CREATE_NO_WINDOW if platform.system() == "Windows" else 0,
            )

            process_id = ProcessId(str(process.pid))
            self._processes[executable_path] = process_id

            if self._logger:
                await self._logger.log_application_launched(
                    executable_path, str(process_id)
                )

            return process_id

        except Exception as e:
            raise RuntimeError(f"Failed to launch {executable_path}: {e}")

    async def terminate(self, process_id: str) -> None:
        """Terminate a process gracefully.

        Args:
            process_id: The process ID to terminate
        """
        try:
            pid = int(process_id)
            process = psutil.Process(pid)

            # Try graceful termination first
            process.terminate()

            # Wait for process to terminate
            timeout = self._settings.app_terminate_timeout_ms / 1000
            process.wait(timeout=timeout)

        except psutil.NoSuchProcess:
            pass  # Process already gone
        except psutil.TimeoutExpired:
            # Force kill if graceful termination timed out
            try:
                process = psutil.Process(pid)
                process.kill()
            except psutil.NoSuchProcess:
                pass

        if self._logger:
            await self._logger.log_application_closed(process_id)

    async def is_running(self, process_id: str) -> bool:
        """Check if a process is running.

        Args:
            process_id: The process ID to check

        Returns:
            True if the process is running
        """
        try:
            pid = int(process_id)
            process = psutil.Process(pid)
            return process.is_running() and process.status() != psutil.STATUS_ZOMBIE
        except (psutil.NoSuchProcess, ValueError):
            return False

    async def get_process_info(self, process_id: str) -> Optional[ProcessInfo]:
        """Get process information.

        Args:
            process_id: The process ID

        Returns:
            ProcessInfo if found, None otherwise
        """
        try:
            pid = int(process_id)
            process = psutil.Process(pid)
            memory_info = process.memory_info()
            return ProcessInfo(
                pid=pid,
                name=process.name(),
                status=process.status(),
                memory_mb=memory_info.rss / 1024 / 1024,
                cpu_percent=process.cpu_percent(interval=0.1),
            )
        except (psutil.NoSuchProcess, ValueError):
            return None

    def _validate_path(self, path: str) -> bool:
        """Validate executable path."""
        import os
        return os.path.isfile(path) or self._is_in_path(path)

    def _is_in_path(self, name: str) -> bool:
        """Check if executable is in system PATH."""
        import shutil
        return shutil.which(name) is not None
