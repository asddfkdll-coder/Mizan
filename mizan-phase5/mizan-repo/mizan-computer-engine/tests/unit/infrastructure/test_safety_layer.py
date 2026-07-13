"""Unit tests for safety layer."""
import pytest

from src.infrastructure.safety.safety_layer import SafetyLayer
from src.domain.entities.safety_rule import SafetyRule, RuleCategory, RuleSeverity
from src.domain.exceptions.safety_exceptions import DangerousOperationError


class TestSafetyLayer:
    def test_is_safe_for_safe_action(self):
        layer = SafetyLayer()
        assert layer.is_safe("click button")

    def test_is_safe_for_dangerous_action(self):
        layer = SafetyLayer()
        assert not layer.is_safe("format C:")

    def test_validate_safe_action(self):
        layer = SafetyLayer()
        layer.validate("click at 100,200")  # Should not raise

    def test_validate_dangerous_action(self):
        layer = SafetyLayer()
        with pytest.raises(DangerousOperationError):
            layer.validate("regedit")

    def test_add_rule(self):
        layer = SafetyLayer()
        rule = SafetyRule(
            rule_id="custom-1",
            name="Custom Rule",
            description="Blocks custom action",
            category=RuleCategory.UI_INTERACTION,
            severity=RuleSeverity.BLOCKING,
            pattern=r"forbidden",
        )
        layer.add_rule(rule)
        assert not layer.is_safe("this is forbidden")

    def test_remove_rule(self):
        layer = SafetyLayer()
        layer.remove_rule("fs_no_format")
        # After removing format rule, format should be safe
        # (other rules might still catch it)
        active = layer.get_active_rules()
        assert "fs_no_format" not in [r.rule_id for r in active]

    def test_default_rules_loaded(self):
        layer = SafetyLayer()
        rules = layer.get_active_rules()
        assert len(rules) >= 7  # At least default rules

    def test_get_violated_rules(self):
        layer = SafetyLayer()
        rules = layer.get_violated_rules("format C:", {})
        assert len(rules) > 0
