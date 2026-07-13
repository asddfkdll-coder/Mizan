"""Execution management API endpoints."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

router = APIRouter()


class CreateExecutionRequest(BaseModel):
    name: str
    description: str
    priority: str = "normal"


class AddStepRequest(BaseModel):
    step_type: str
    description: str
    parameters: dict[str, Any]


class ExecutionResponse(BaseModel):
    success: bool
    data: dict[str, Any] | None = None
    error: str | None = None


def get_use_case():
    from src.interfaces.api.main import app_state
    return app_state["execute_workflow"]


@router.post("/", response_model=ExecutionResponse)
async def create_execution(
    request: CreateExecutionRequest,
    use_case=Depends(get_use_case),
):
    """Create a new execution."""
    try:
        result = await use_case.create_execution(
            name=request.name,
            description=request.description,
            priority=request.priority,
        )
        return ExecutionResponse(success=True, data=result.__dict__)
    except Exception as e:
        return ExecutionResponse(success=False, error=str(e))


@router.post("/{execution_id}/steps")
async def add_step(
    execution_id: str,
    request: AddStepRequest,
    use_case=Depends(get_use_case),
):
    """Add a step to an execution."""
    try:
        result = await use_case.add_step(
            execution_id=execution_id,
            step_type=request.step_type,
            description=request.description,
            parameters=request.parameters,
        )
        return ExecutionResponse(success=True, data=result.__dict__)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/{execution_id}/start")
async def start_execution(execution_id: str, use_case=Depends(get_use_case)):
    """Start an execution."""
    try:
        result = await use_case.start_execution(execution_id)
        return ExecutionResponse(success=True, data=result.__dict__)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/{execution_id}/cancel")
async def cancel_execution(execution_id: str, use_case=Depends(get_use_case)):
    """Cancel an execution."""
    try:
        result = await use_case.cancel_execution(execution_id)
        return ExecutionResponse(success=True, data=result.__dict__)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.get("/{execution_id}")
async def get_execution(execution_id: str, use_case=Depends(get_use_case)):
    """Get execution status."""
    try:
        result = await use_case.get_execution(execution_id)
        return ExecutionResponse(success=True, data=result.__dict__)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.get("/")
async def list_executions(use_case=Depends(get_use_case)):
    """List all executions."""
    try:
        result = await use_case.list_executions()
        return ExecutionResponse(success=True, data={"executions": [e.__dict__ for e in result]})
    except Exception as e:
        return ExecutionResponse(success=False, error=str(e))
