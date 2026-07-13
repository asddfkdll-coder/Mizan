"""Application management API endpoints."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from src.application.dto.application_dto import ApplicationDTO

router = APIRouter()


class RegisterApplicationRequest(BaseModel):
    name: str
    executable_path: str
    arguments: list[str] | None = None


class ApplicationResponse(BaseModel):
    success: bool
    data: dict[str, Any] | None = None
    error: str | None = None


def get_use_case():
    from src.interfaces.api.main import app_state
    return app_state["manage_applications"]


@router.post("/register", response_model=ApplicationResponse)
async def register_app(
    request: RegisterApplicationRequest,
    use_case=Depends(get_use_case),
):
    """Register a new application."""
    try:
        result = await use_case.register(
            name=request.name,
            executable_path=request.executable_path,
            arguments=request.arguments,
        )
        return ApplicationResponse(success=True, data=result.__dict__)
    except Exception as e:
        return ApplicationResponse(success=False, error=str(e))


@router.post("/{name}/launch", response_model=ApplicationResponse)
async def launch_app(name: str, use_case=Depends(get_use_case)):
    """Launch an application."""
    try:
        result = await use_case.launch(name)
        return ApplicationResponse(success=True, data=result.__dict__)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/{name}/close", response_model=ApplicationResponse)
async def close_app(name: str, use_case=Depends(get_use_case)):
    """Close an application."""
    try:
        result = await use_case.close(name)
        return ApplicationResponse(success=True, data=result.__dict__)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.get("/{name}/status", response_model=ApplicationResponse)
async def get_app_status(name: str, use_case=Depends(get_use_case)):
    """Get application status."""
    try:
        result = await use_case.get_status(name)
        return ApplicationResponse(success=True, data=result.__dict__)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.get("/", response_model=ApplicationResponse)
async def list_apps(use_case=Depends(get_use_case)):
    """List all managed applications."""
    try:
        result = await use_case.list_all()
        return ApplicationResponse(success=True, data={"applications": [r.__dict__ for r in result]})
    except Exception as e:
        return ApplicationResponse(success=False, error=str(e))
