"""Log query API endpoints."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel

router = APIRouter()


class LogResponse(BaseModel):
    success: bool
    data: dict[str, Any] | None = None
    error: str | None = None


def get_use_case():
    from src.interfaces.api.main import app_state
    return app_state["query_logs"]


@router.get("/time-range")
async def get_logs_by_time_range(
    start: str,
    end: str,
    use_case=Depends(get_use_case),
):
    """Get logs within time range."""
    try:
        result = await use_case.get_logs_by_time_range(start, end)
        return LogResponse(success=True, data={"logs": [l.__dict__ for l in result]})
    except Exception as e:
        return LogResponse(success=False, error=str(e))


@router.get("/level/{level}")
async def get_logs_by_level(level: str, use_case=Depends(get_use_case)):
    """Get logs by level."""
    try:
        result = await use_case.get_logs_by_level(level)
        return LogResponse(success=True, data={"logs": [l.__dict__ for l in result]})
    except Exception as e:
        return LogResponse(success=False, error=str(e))


@router.get("/category/{category}")
async def get_logs_by_category(category: str, use_case=Depends(get_use_case)):
    """Get logs by category."""
    try:
        result = await use_case.get_logs_by_category(category)
        return LogResponse(success=True, data={"logs": [l.__dict__ for l in result]})
    except Exception as e:
        return LogResponse(success=False, error=str(e))
