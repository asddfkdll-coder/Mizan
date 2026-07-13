"""Unit tests for application use cases."""
import pytest
from unittest.mock import AsyncMock, MagicMock

from src.application.use_cases.manage_applications import ManageApplicationsUseCase
from src.application.use_cases.manage_windows import ManageWindowsUseCase
from src.application.use_cases.execute_workflow import ExecuteWorkflowUseCase
from src.domain.entities.managed_application import ManagedApplication, ApplicationState
from src.domain.entities.execution import Execution, ExecutionStatus
from src.domain.value_objects import ApplicationPath, ExecutionId


@pytest.fixture
def mock_app_repo():
    return AsyncMock()

@pytest.fixture
def mock_app_mgr():
    return AsyncMock()

@pytest.fixture
def mock_logger():
    return AsyncMock()

@pytest.fixture
def mock_win_repo():
    return AsyncMock()

@pytest.fixture
def mock_win_mgr():
    return AsyncMock()

@pytest.fixture
def mock_exec_repo():
    return AsyncMock()

@pytest.fixture
def mock_exec_engine():
    return AsyncMock()


class TestManageApplicationsUseCase:
    @pytest.mark.asyncio
    async def test_register_new_application(self, mock_app_repo, mock_app_mgr, mock_logger):
        mock_app_repo.get_by_name.return_value = None
        use_case = ManageApplicationsUseCase(
            repository=mock_app_repo,
            manager=mock_app_mgr,
            logger=mock_logger,
        )

        result = await use_case.register("test-app", "/test/app")

        assert result.name == "test-app"
        assert result.executable_path == "/test/app"
        mock_app_repo.save.assert_called_once()

    @pytest.mark.asyncio
    async def test_register_existing_application(self, mock_app_repo, mock_app_mgr, mock_logger):
        existing = ManagedApplication(
            name="test-app",
            executable_path=ApplicationPath("/test/app"),
        )
        mock_app_repo.get_by_name.return_value = existing
        use_case = ManageApplicationsUseCase(
            repository=mock_app_repo,
            manager=mock_app_mgr,
            logger=mock_logger,
        )

        result = await use_case.register("test-app", "/test/app")

        assert result.name == "test-app"

    @pytest.mark.asyncio
    async def test_launch_application(self, mock_app_repo, mock_app_mgr, mock_logger):
        from src.domain.value_objects import ProcessId

        app = ManagedApplication(
            name="test-app",
            executable_path=ApplicationPath("/test/app"),
        )
        mock_app_repo.get_by_name.return_value = app
        mock_app_mgr.launch.return_value = ProcessId("12345")
        use_case = ManageApplicationsUseCase(
            repository=mock_app_repo,
            manager=mock_app_mgr,
            logger=mock_logger,
        )

        result = await use_case.launch("test-app")

        assert result.state == "running"
        mock_app_mgr.launch.assert_called_once()


class TestManageWindowsUseCase:
    @pytest.mark.asyncio
    async def test_list_windows(self, mock_win_repo, mock_win_mgr, mock_logger):
        mock_win_repo.get_all.return_value = []
        use_case = ManageWindowsUseCase(
            repository=mock_win_repo,
            manager=mock_win_mgr,
            logger=mock_logger,
        )

        result = await use_case.list_windows()

        assert result == []
        mock_win_repo.get_all.assert_called_once()


class TestExecuteWorkflowUseCase:
    @pytest.mark.asyncio
    async def test_create_execution(self, mock_exec_repo, mock_exec_engine, mock_logger):
        mock_exec_repo.save.return_value = None
        use_case = ExecuteWorkflowUseCase(
            repository=mock_exec_repo,
            engine=mock_exec_engine,
            logger=mock_logger,
        )

        result = await use_case.create_execution("test-flow", "Test execution")

        assert result.name == "test-flow"
        assert result.status == "pending"
        mock_exec_repo.save.assert_called_once()

    @pytest.mark.asyncio
    async def test_get_execution(self, mock_exec_repo, mock_exec_engine, mock_logger):
        execution = Execution(
            execution_id=ExecutionId("test-id"),
            name="test-flow",
            description="Test",
        )
        mock_exec_repo.get_by_id.return_value = execution
        use_case = ExecuteWorkflowUseCase(
            repository=mock_exec_repo,
            engine=mock_exec_engine,
            logger=mock_logger,
        )

        result = await use_case.get_execution("test-id")

        assert result.name == "test-flow"
