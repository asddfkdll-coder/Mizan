"""Window management API endpoints."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

router = APIRouter()


class WindowResponse(BaseModel):
    success: bool
    data: dict[str, Any] | None = None
    error: str | None = None


def get_use_case():
    from src.interfaces.api.main import app_state
    return app_state["manage_windows"]


@router.get("/", response_model=WindowResponse)
async def list_windows(use_case=Depends(get_use_case)):
    """List all tracked windows."""
    try:
        result = await use_case.list_windows()
        return WindowResponse(success=True, data={"windows": [w.__dict__ for w in result]})
    except Exception as e:
        return WindowResponse(success=False, error=str(e))


@router.post("/{window_id}/focus", response_model=WindowResponse)
async def focus_window(window_id: str, use_case=Depends(get_use_case)):
    """Focus a window."""
    try:
        result = await use_case.focus_window(window_id)
        return WindowResponse(success=True, data=result.__dict__)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/{window_id}/minimize", response_model=WindowResponse)
async def minimize_window(window_id: str, use_case=Depends(get_use_case)):
    """Minimize a window."""
    try:
        result = await use_case.minimize_window(window_id)
        return WindowResponse(success=True, data=result.__dict__)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/{window_id}/maximize", response_model=WindowResponse)
async def maximize_window(window_id: str, use_case=Depends(get_use_case)):
    """Maximize a window."""
    try:
        result = await use_case.maximize_window(window_id)
        return WindowResponse(success=True, data=result.__dict__)
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/{window_id}/close")
async def close_window(window_id: str, use_case=Depends(get_use_case)):
    """Close a window."""
    try:
        await use_case.close_window(window_id)
        return {"success": True}
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/refresh")
async def refresh_windows(use_case=Depends(get_use_case)):
    """Refresh window list from system."""
    try:
        result = await use_case.refresh_windows()
        return WindowResponse(success=True, data={"windows": [w.__dict__ for w in result]})
    except Exception as e:
        return WindowResponse(success=False, error=str(e))
