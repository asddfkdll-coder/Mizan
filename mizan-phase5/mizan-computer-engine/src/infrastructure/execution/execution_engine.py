"""Computer Action Engine - executes commands and manages sequences."""
from __future__ import annotations

import asyncio
import platform
import time
from dataclasses import dataclass
from typing import Any, Optional

import pyautogui

from src.domain.entities.execution import Execution, ExecutionStatus
from src.domain.entities.execution_step import ExecutionStep, StepType, StepStatus
from src.domain.events.execution_events import (
    ExecutionStepStarted,
    ExecutionStepCompleted,
    ExecutionStepFailed,
)
from src.domain.exceptions.execution_exceptions import (
    StepExecutionError,
    StepRetryExhaustedError,
)
from src.infrastructure.config.settings import get_settings
from src.infrastructure.event_bus.event_bus import EventBus
from src.infrastructure.logging.activity_logger import ActivityLogger


@dataclass(slots=True)
class ExecutionEngine:
    """Engine that executes computer action sequences."""

    event_bus: Optional[EventBus] = None
    logger: Optional[ActivityLogger] = None

    def __post_init__(self) -> None:
        self._settings = get_settings()
        self._running: dict[str, Execution] = {}
        self._cancelled: set[str] = set()
        pyautogui.FAILSAFE = True
        pyautogui.PAUSE = 0.5

    async def run(self, execution: Execution) -> None:
        """Run an execution workflow.

        Args:
            execution: The execution to run
        """
        execution_id = str(execution.execution_id)
        self._running[execution_id] = execution

        try:
            for step in execution.steps:
                if execution_id in self._cancelled:
                    execution.cancel()
                    break

                if execution.status == ExecutionStatus.PAUSED:
                    await self._wait_for_resume(execution)

                await self._execute_step(execution, step)

                if step.status == StepStatus.FAILED:
                    event = execution.fail(step.error or "Unknown error")
                    if self.event_bus:
                        await self.event_bus.publish("execution.failed", event)
                    break

                execution.advance()
            else:
                # All steps completed
                if execution.status != ExecutionStatus.CANCELLED:
                    event = execution.complete()
                    if self.event_bus:
                        await self.event_bus.publish("execution.completed", event)

        except Exception as e:
            event = execution.fail(str(e))
            if self.event_bus:
                await self.event_bus.publish("execution.failed", event)
        finally:
            self._running.pop(execution_id, None)
            self._cancelled.discard(execution_id)

    async def cancel(self, execution_id: str) -> None:
        """Cancel a running execution."""
        self._cancelled.add(execution_id)

    async def pause(self, execution_id: str) -> None:
        """Pause a running execution."""
        if execution_id in self._running:
            self._running[execution_id].pause()

    async def resume(self, execution_id: str) -> None:
        """Resume a paused execution."""
        if execution_id in self._running:
            self._running[execution_id].resume()

    async def _execute_step(self, execution: Execution, step: ExecutionStep) -> None:
        """Execute a single step with retry logic."""
        step.start()

        event = ExecutionStepStarted(
            execution_id=execution.execution_id,
            step_number=step.step_number,
            step_type=step.step_type.name,
            timestamp=step.start_time,
        )
        if self.event_bus:
            await self.event_bus.publish("execution.step.started", event)

        success = False
        while not success:
            try:
                result = await self._perform_action(step)
                step.complete(result)

                event = ExecutionStepCompleted(
                    execution_id=execution.execution_id,
                    step_number=step.step_number,
                    result=result,
                    timestamp=step.end_time,
                )
                if self.event_bus:
                    await self.event_bus.publish("execution.step.completed", event)

                success = True

            except Exception as e:
                step.fail(str(e))

                if step.can_retry():
                    step.retry()
                    await asyncio.sleep(self._settings.execution_retry_delay_ms / 1000)
                else:
                    event = ExecutionStepFailed(
                        execution_id=execution.execution_id,
                        step_number=step.step_number,
                        error=str(e),
                        timestamp=step.end_time,
                    )
                    if self.event_bus:
                        await self.event_bus.publish("execution.step.failed", event)
                    break

    async def _perform_action(self, step: ExecutionStep) -> Any:
        """Perform the actual action for a step."""
        params = step.parameters

        if step.step_type == StepType.CLICK:
            x = params.get("x", 0)
            y = params.get("y", 0)
            clicks = params.get("clicks", 1)
            button = params.get("button", "left")
            return await self._click(x, y, clicks, button)

        elif step.step_type == StepType.TYPE:
            text = params.get("text", "")
            interval = params.get("interval", 0.01)
            return await self._type(text, interval)

        elif step.step_type == StepType.WAIT:
            duration_ms = params.get("duration_ms", 1000)
            return await self._wait(duration_ms)

        elif step.step_type == StepType.LAUNCH:
            path = params.get("path", "")
            args = params.get("arguments", [])
            return await self._launch(path, args)

        elif step.step_type == StepType.CLOSE:
            process_name = params.get("process_name", "")
            return await self._close(process_name)

        elif step.step_type == StepType.FOCUS:
            window_title = params.get("window_title", "")
            return await self._focus(window_title)

        elif step.step_type == StepType.HOTKEY:
            keys = params.get("keys", [])
            return await self._hotkey(keys)

        elif step.step_type == StepType.SCROLL:
            amount = params.get("amount", 0)
            x = params.get("x")
            y = params.get("y")
            return await self._scroll(amount, x, y)

        elif step.step_type == StepType.CUSTOM:
            action = params.get("action", "")
            return {"custom_action": action, "status": "completed"}

        else:
            raise ValueError(f"Unknown step type: {step.step_type}")

    async def _click(self, x: int, y: int, clicks: int, button: str) -> dict:
        """Perform a mouse click."""
        pyautogui.click(x, y, clicks=clicks, button=button)
        return {"action": "click", "x": x, "y": y, "clicks": clicks}

    async def _type(self, text: str, interval: float) -> dict:
        """Type text."""
        pyautogui.typewrite(text, interval=interval)
        return {"action": "type", "text_length": len(text)}

    async def _wait(self, duration_ms: int) -> dict:
        """Wait for a duration."""
        await asyncio.sleep(duration_ms / 1000)
        return {"action": "wait", "duration_ms": duration_ms}

    async def _launch(self, path: str, args: list[str]) -> dict:
        """Launch an application."""
        import subprocess
        process = subprocess.Popen([path] + args)
        return {"action": "launch", "pid": process.pid}

    async def _close(self, process_name: str) -> dict:
        """Close an application."""
        import psutil
        killed = []
        for proc in psutil.process_iter(["name"]):
            if proc.info["name"] == process_name:
                proc.terminate()
                killed.append(proc.pid)
        return {"action": "close", "killed_pids": killed}

    async def _focus(self, window_title: str) -> dict:
        """Focus a window."""
        # Window focus is handled by WindowManager
        return {"action": "focus", "window": window_title}

    async def _hotkey(self, keys: list[str]) -> dict:
        """Press a hotkey combination."""
        pyautogui.hotkey(*keys)
        return {"action": "hotkey", "keys": keys}

    async def _scroll(self, amount: int, x: Optional[int], y: Optional[int]) -> dict:
        """Scroll the mouse wheel."""
        if x is not None and y is not None:
            pyautogui.scroll(amount, x, y)
        else:
            pyautogui.scroll(amount)
        return {"action": "scroll", "amount": amount}

    async def _wait_for_resume(self, execution: Execution) -> None:
        """Wait for a paused execution to be resumed."""
        while execution.status == ExecutionStatus.PAUSED:
            await asyncio.sleep(0.5)
