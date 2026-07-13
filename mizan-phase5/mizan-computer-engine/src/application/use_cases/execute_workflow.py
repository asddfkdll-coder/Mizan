"""Execute workflow use case."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Optional

from src.application.dto.execution_dto import ExecutionDTO, ExecutionStepDTO
from src.domain.entities.execution import Execution, ExecutionStatus
from src.domain.entities.execution_step import ExecutionStep, StepStatus
from src.domain.exceptions.execution_exceptions import (
    ExecutionNotFoundError,
    ExecutionAlreadyRunningError,
)
from src.domain.repositories.execution_repository import ExecutionRepository
from src.domain.value_objects import ExecutionId
from src.infrastructure.execution.execution_engine import ExecutionEngine
from src.infrastructure.logging.activity_logger import ActivityLogger


@dataclass(slots=True)
class ExecuteWorkflowUseCase:
    """Use case for executing workflows."""

    repository: ExecutionRepository
    engine: ExecutionEngine
    logger: ActivityLogger

    async def create_execution(
        self,
        name: str,
        description: str,
        priority: str = "normal",
    ) -> ExecutionDTO:
        """Create a new execution."""
        execution = Execution(
            execution_id=ExecutionId(),
            name=name,
            description=description,
        )
        await self.repository.save(execution)
        await self.logger.log_execution_created(name)
        return self._to_dto(execution)

    async def add_step(
        self,
        execution_id: str,
        step_type: str,
        description: str,
        parameters: dict[str, Any],
    ) -> ExecutionDTO:
        """Add a step to an execution."""
        execution = await self.repository.get_by_id(ExecutionId(execution_id))
        if not execution:
            raise ExecutionNotFoundError(execution_id)

        step = ExecutionStep(
            step_number=len(execution.steps) + 1,
            step_type=ExecutionStep._type_from_str(step_type),
            description=description,
            parameters=parameters,
        )
        execution.add_step(step)
        await self.repository.save(execution)
        return self._to_dto(execution)

    async def start_execution(self, execution_id: str) -> ExecutionDTO:
        """Start an execution."""
        execution = await self.repository.get_by_id(ExecutionId(execution_id))
        if not execution:
            raise ExecutionNotFoundError(execution_id)

        if execution.is_active:
            raise ExecutionAlreadyRunningError(execution_id)

        event = execution.start()
        await self.repository.save(execution)
        await self.logger.log_execution_started(execution.name)

        # Start execution in background
        await self.engine.run(execution)

        return self._to_dto(execution)

    async def cancel_execution(self, execution_id: str) -> ExecutionDTO:
        """Cancel an execution."""
        execution = await self.repository.get_by_id(ExecutionId(execution_id))
        if not execution:
            raise ExecutionNotFoundError(execution_id)

        event = execution.cancel()
        await self.repository.save(execution)
        await self.logger.log_execution_cancelled(execution.name)
        return self._to_dto(execution)

    async def get_execution(self, execution_id: str) -> ExecutionDTO:
        """Get execution status."""
        execution = await self.repository.get_by_id(ExecutionId(execution_id))
        if not execution:
            raise ExecutionNotFoundError(execution_id)
        return self._to_dto(execution)

    async def list_executions(self) -> list[ExecutionDTO]:
        """List all executions."""
        executions = await self.repository.get_active()
        return [self._to_dto(e) for e in executions]

    def _to_dto(self, execution: Execution) -> ExecutionDTO:
        return ExecutionDTO(
            execution_id=str(execution.execution_id),
            name=execution.name,
            description=execution.description,
            status=execution.status.name.lower(),
            priority=execution.priority.name.lower(),
            steps=[],
            current_step=execution.current_step_index,
            progress_percentage=execution.progress_percentage,
            duration_ms=execution.duration_ms,
            created_at=execution.created_at.isoformat(),
            tags=list(execution.tags),
        )
