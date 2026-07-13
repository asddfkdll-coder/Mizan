"""Unit tests for in-memory repositories."""
import pytest

from src.infrastructure.persistence.in_memory_repositories import (
    InMemoryExecutionRepository,
    InMemoryWindowRepository,
    InMemoryApplicationRepository,
    InMemoryActivityLogRepository,
    InMemorySafetyRuleRepository,
)
from src.domain.entities.execution import Execution, ExecutionStatus
from src.domain.entities.window import Window, WindowState
from src.domain.entities.managed_application import ManagedApplication
from src.domain.entities.activity_log_entry import ActivityLogEntry, LogLevel, LogCategory
from src.domain.entities.safety_rule import SafetyRule, RuleCategory, RuleSeverity
from src.domain.value_objects import ExecutionId, WindowId, OperationId, ApplicationPath


class TestInMemoryExecutionRepository:
    @pytest.mark.asyncio
    async def test_save_and_get(self):
        repo = InMemoryExecutionRepository()
        execution = Execution(
            execution_id=ExecutionId("test-1"),
            name="test",
            description="Test execution",
        )
        await repo.save(execution)

        result = await repo.get_by_id(ExecutionId("test-1"))
        assert result is not None
        assert result.name == "test"

    @pytest.mark.asyncio
    async def test_get_nonexistent(self):
        repo = InMemoryExecutionRepository()
        result = await repo.get_by_id(ExecutionId("nonexistent"))
        assert result is None

    @pytest.mark.asyncio
    async def test_delete(self):
        repo = InMemoryExecutionRepository()
        execution = Execution(
            execution_id=ExecutionId("test-1"),
            name="test",
            description="Test",
        )
        await repo.save(execution)
        await repo.delete(ExecutionId("test-1"))

        result = await repo.get_by_id(ExecutionId("test-1"))
        assert result is None


class TestInMemoryWindowRepository:
    @pytest.mark.asyncio
    async def test_save_and_get(self):
        repo = InMemoryWindowRepository()
        window = Window(
            window_id=WindowId("win-1"),
            title="Test Window",
            process_name="test.exe",
        )
        await repo.save(window)

        result = await repo.get_by_id(WindowId("win-1"))
        assert result is not None
        assert result.title == "Test Window"

    @pytest.mark.asyncio
    async def test_get_all(self):
        repo = InMemoryWindowRepository()
        await repo.save(Window(window_id=WindowId("1"), title="A", process_name="a.exe"))
        await repo.save(Window(window_id=WindowId("2"), title="B", process_name="b.exe"))

        result = await repo.get_all()
        assert len(result) == 2


class TestInMemoryApplicationRepository:
    @pytest.mark.asyncio
    async def test_save_and_get_by_name(self):
        repo = InMemoryApplicationRepository()
        app = ManagedApplication(
            name="test-app",
            executable_path=ApplicationPath("/test/app"),
        )
        await repo.save(app)

        result = await repo.get_by_name("test-app")
        assert result is not None
        assert result.name == "test-app"


class TestInMemoryActivityLogRepository:
    @pytest.mark.asyncio
    async def test_save_and_get_by_level(self):
        repo = InMemoryActivityLogRepository()
        entry = ActivityLogEntry(
            log_id=OperationId(),
            timestamp=__import__("datetime").datetime.utcnow(),
            level=LogLevel.ERROR,
            category=LogCategory.EXECUTION,
            message="Test error",
        )
        await repo.save(entry)

        result = await repo.get_by_level(LogLevel.ERROR)
        assert len(result) == 1
        assert result[0].message == "Test error"


class TestInMemorySafetyRuleRepository:
    @pytest.mark.asyncio
    async def test_save_and_get_active(self):
        repo = InMemorySafetyRuleRepository()
        rule = SafetyRule(
            rule_id="test-1",
            name="Test Rule",
            description="Test",
            category=RuleCategory.FILE_SYSTEM,
            severity=RuleSeverity.BLOCKING,
            pattern=r"test",
        )
        await repo.save(rule)

        result = await repo.get_active()
        assert len(result) == 1
        assert result[0].rule_id == "test-1"
