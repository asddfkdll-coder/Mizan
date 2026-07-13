"""Queue management API endpoints."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

router = APIRouter()


class EnqueueRequest(BaseModel):
    execution_id: str
    priority: str = "normal"


class QueueResponse(BaseModel):
    success: bool
    data: dict[str, Any] | None = None
    error: str | None = None


def get_use_case():
    from src.interfaces.api.main import app_state
    return app_state["manage_queue"]


@router.post("/enqueue")
async def enqueue(request: EnqueueRequest, use_case=Depends(get_use_case)):
    """Add an item to the queue."""
    try:
        result = await use_case.enqueue(
            execution_id=request.execution_id,
            priority=request.priority,
        )
        return QueueResponse(success=True, data=result.__dict__)
    except Exception as e:
        return QueueResponse(success=False, error=str(e))


@router.post("/dequeue")
async def dequeue(use_case=Depends(get_use_case)):
    """Get next item from queue."""
    try:
        result = await use_case.dequeue()
        if result:
            return QueueResponse(success=True, data=result.__dict__)
        return QueueResponse(success=True, data=None)
    except Exception as e:
        return QueueResponse(success=False, error=str(e))


@router.post("/{queue_id}/cancel")
async def cancel_item(queue_id: str, use_case=Depends(get_use_case)):
    """Cancel a queued item."""
    try:
        await use_case.cancel_item(queue_id)
        return {"success": True}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/status")
async def get_queue_status(use_case=Depends(get_use_case)):
    """Get queue status."""
    try:
        result = await use_case.get_queue_status()
        return QueueResponse(success=True, data=result)
    except Exception as e:
        return QueueResponse(success=False, error=str(e))


@router.get("/")
async def list_items(use_case=Depends(get_use_case)):
    """List all queue items."""
    try:
        result = await use_case.list_items()
        return QueueResponse(success=True, data={"items": [i.__dict__ for i in result]})
    except Exception as e:
        return QueueResponse(success=False, error=str(e))
