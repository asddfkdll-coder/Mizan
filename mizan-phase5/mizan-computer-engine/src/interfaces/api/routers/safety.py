"""Safety management API endpoints."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel

router = APIRouter()


class ValidateRequest(BaseModel):
    action: str
    context: dict[str, Any] | None = None


class AddRuleRequest(BaseModel):
    rule_id: str
    name: str
    description: str
    category: str
    severity: str
    pattern: str


class SafetyResponse(BaseModel):
    success: bool
    data: dict[str, Any] | None = None
    error: str | None = None


def get_use_case():
    from src.interfaces.api.main import app_state
    return app_state["validate_safety"]


@router.post("/validate")
async def validate_action(request: ValidateRequest, use_case=Depends(get_use_case)):
    """Validate an action for safety."""
    try:
        result = await use_case.validate_action(
            action=request.action,
            context=request.context,
        )
        return SafetyResponse(success=True, data=result)
    except Exception as e:
        return SafetyResponse(success=False, error=str(e))


@router.post("/rules")
async def add_rule(request: AddRuleRequest, use_case=Depends(get_use_case)):
    """Add a safety rule."""
    try:
        await use_case.add_rule(
            rule_id=request.rule_id,
            name=request.name,
            description=request.description,
            category=request.category,
            severity=request.severity,
            pattern=request.pattern,
        )
        return SafetyResponse(success=True, data={"message": "Rule added"})
    except Exception as e:
        return SafetyResponse(success=False, error=str(e))


@router.get("/rules")
async def list_rules(use_case=Depends(get_use_case)):
    """List all safety rules."""
    try:
        result = await use_case.list_rules()
        return SafetyResponse(success=True, data={"rules": result})
    except Exception as e:
        return SafetyResponse(success=False, error=str(e))
