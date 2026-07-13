"""Manage windows use case."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from src.application.dto.window_dto import WindowDTO, WindowStateDTO
from src.domain.entities.window import Window, WindowState
from src.domain.repositories.window_repository import WindowRepository
from src.domain.value_objects import WindowId
from src.infrastructure.window_management.window_manager import WindowManager
from src.infrastructure.logging.activity_logger import ActivityLogger


@dataclass(slots=True)
class ManageWindowsUseCase:
    """Use case for managing windows."""

    repository: WindowRepository
    manager: WindowManager
    logger: ActivityLogger

    async def list_windows(self) -> list[WindowDTO]:
        """List all tracked windows."""
        windows = await self.repository.get_all()
        return [self._to_dto(w) for w in windows]

    async def focus_window(self, window_id: str) -> WindowDTO:
        """Focus a window."""
        window = await self.repository.get_by_id(WindowId(window_id))
        if not window:
            raise ValueError(f"Window not found: {window_id}")

        await self.manager.focus_window(window.title)
        window.activate()
        await self.repository.save(window)
        await self.logger.log_window_focused(window.title)
        return self._to_dto(window)

    async def minimize_window(self, window_id: str) -> WindowDTO:
        """Minimize a window."""
        window = await self.repository.get_by_id(WindowId(window_id))
        if not window:
            raise ValueError(f"Window not found: {window_id}")

        await self.manager.minimize_window(window.title)
        window.minimize()
        await self.repository.save(window)
        return self._to_dto(window)

    async def maximize_window(self, window_id: str) -> WindowDTO:
        """Maximize a window."""
        window = await self.repository.get_by_id(WindowId(window_id))
        if not window:
            raise ValueError(f"Window not found: {window_id}")

        await self.manager.maximize_window(window.title)
        window.maximize()
        await self.repository.save(window)
        return self._to_dto(window)

    async def close_window(self, window_id: str) -> None:
        """Close a window."""
        window = await self.repository.get_by_id(WindowId(window_id))
        if not window:
            raise ValueError(f"Window not found: {window_id}")

        await self.manager.close_window(window.title)
        window.close()
        await self.repository.save(window)
        await self.logger.log_window_closed(window.title)

    async def refresh_windows(self) -> list[WindowDTO]:
        """Refresh window list from system."""
        windows = await self.manager.list_windows()
        result = []
        for w in windows:
            window = Window(
                window_id=WindowId(),
                title=w.title,
                process_name=w.process_name,
                state=WindowState.NORMAL,
                is_active=w.is_active,
            )
            await self.repository.save(window)
            result.append(self._to_dto(window))
        return result

    def _to_dto(self, window: Window) -> WindowDTO:
        region = window.region
        return WindowDTO(
            window_id=str(window.window_id),
            title=window.title,
            process_name=window.process_name,
            state=WindowStateDTO(window.state.name.lower()),
            is_active=window.is_active,
            x=region.x if region else None,
            y=region.y if region else None,
            width=region.width if region else None,
            height=region.height if region else None,
            metadata=dict(window.metadata),
        )
