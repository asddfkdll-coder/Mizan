"""Manage applications use case."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

from src.application.dto.application_dto import ApplicationDTO, ApplicationStateDTO
from src.domain.entities.managed_application import (
    ManagedApplication,
    ApplicationState,
)
from src.domain.exceptions.application_exceptions import (
    ApplicationLaunchError,
    ApplicationNotFoundError,
)
from src.domain.repositories.application_repository import ApplicationRepository
from src.domain.value_objects import ApplicationPath
from src.infrastructure.application_management.application_manager import (
    ApplicationManager,
)
from src.infrastructure.logging.activity_logger import ActivityLogger


@dataclass(slots=True)
class ManageApplicationsUseCase:
    """Use case for managing applications."""

    repository: ApplicationRepository
    manager: ApplicationManager
    logger: ActivityLogger

    async def register(
        self,
        name: str,
        executable_path: str,
        arguments: list[str] | None = None,
    ) -> ApplicationDTO:
        """Register a new application for management."""
        existing = await self.repository.get_by_name(name)
        if existing:
            return self._to_dto(existing)

        app = ManagedApplication(
            name=name,
            executable_path=ApplicationPath(path=executable_path),
            arguments=arguments or [],
        )
        await self.repository.save(app)
        await self.logger.log_application_registered(name, executable_path)
        return self._to_dto(app)

    async def launch(self, name: str) -> ApplicationDTO:
        """Launch an application."""
        app = await self.repository.get_by_name(name)
        if not app:
            raise ApplicationNotFoundError(name)

        try:
            process_id = await self.manager.launch(
                app.executable_path.path,
                app.arguments,
            )
            app.mark_running(process_id)
            await self.repository.save(app)
            await self.logger.log_application_launched(name, str(process_id))
        except Exception as e:
            app.mark_crashed(str(e))
            await self.repository.save(app)
            raise ApplicationLaunchError(name, str(e))

        return self._to_dto(app)

    async def close(self, name: str) -> ApplicationDTO:
        """Close an application."""
        app = await self.repository.get_by_name(name)
        if not app:
            raise ApplicationNotFoundError(name)

        if app.process_id:
            await self.manager.terminate(str(app.process_id))
            app.mark_stopped()
            await self.repository.save(app)
            await self.logger.log_application_closed(name)

        return self._to_dto(app)

    async def get_status(self, name: str) -> ApplicationDTO:
        """Get application status."""
        app = await self.repository.get_by_name(name)
        if not app:
            raise ApplicationNotFoundError(name)
        return self._to_dto(app)

    async def list_all(self) -> list[ApplicationDTO]:
        """List all managed applications."""
        apps = await self.repository.get_all()
        return [self._to_dto(app) for app in apps]

    def _to_dto(self, app: ManagedApplication) -> ApplicationDTO:
        return ApplicationDTO(
            name=app.name,
            executable_path=app.executable_path.path,
            state=ApplicationStateDTO(app.state.name.lower()),
            process_id=str(app.process_id) if app.process_id else None,
            start_time=app.start_time.isoformat() if app.start_time else None,
            end_time=app.end_time.isoformat() if app.end_time else None,
            arguments=list(app.arguments),
            metadata=dict(app.metadata),
        )
