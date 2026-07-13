"""FastAPI application entry point."""
from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from src.infrastructure.config.settings import get_settings
from src.infrastructure.logging.logger_config import configure_logging
from src.infrastructure.persistence.in_memory_repositories import (
    InMemoryExecutionRepository,
    InMemoryWindowRepository,
    InMemoryApplicationRepository,
    InMemoryActivityLogRepository,
    InMemorySafetyRuleRepository,
)
from src.infrastructure.event_bus.event_bus import InMemoryEventBus
from src.infrastructure.logging.activity_logger import ActivityLogger
from src.infrastructure.application_management.application_manager import ApplicationManager
from src.infrastructure.window_management.window_manager import create_window_manager
from src.infrastructure.execution.execution_engine import ExecutionEngine
from src.infrastructure.queue.execution_queue import ExecutionQueue
from src.infrastructure.safety.safety_layer import SafetyLayer

from src.application.use_cases.manage_applications import ManageApplicationsUseCase
from src.application.use_cases.manage_windows import ManageWindowsUseCase
from src.application.use_cases.execute_workflow import ExecuteWorkflowUseCase
from src.application.use_cases.manage_queue import ManageQueueUseCase
from src.application.use_cases.validate_safety import ValidateSafetyUseCase
from src.application.use_cases.query_logs import QueryLogsUseCase

from src.interfaces.api.routers import (
    applications,
    windows,
    executions,
    queue as queue_router,
    safety,
    logs,
)

# Global state
app_state = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager."""
    # Startup
    settings = get_settings()
    configure_logging(settings)

    # Initialize infrastructure
    event_bus = InMemoryEventBus()
    logger = ActivityLogger()

    exec_repo = InMemoryExecutionRepository()
    win_repo = InMemoryWindowRepository()
    app_repo = InMemoryApplicationRepository()
    log_repo = InMemoryActivityLogRepository()
    safety_repo = InMemorySafetyRuleRepository()

    app_mgr = ApplicationManager(logger=logger)
    win_mgr = create_window_manager()
    exec_engine = ExecutionEngine(event_bus=event_bus, logger=logger)
    queue = ExecutionQueue(repository=exec_repo, max_size=settings.queue_max_size)
    safety_layer = SafetyLayer()

    # Initialize use cases
    app_state["manage_applications"] = ManageApplicationsUseCase(
        repository=app_repo,
        manager=app_mgr,
        logger=logger,
    )
    app_state["manage_windows"] = ManageWindowsUseCase(
        repository=win_repo,
        manager=win_mgr,
        logger=logger,
    )
    app_state["execute_workflow"] = ExecuteWorkflowUseCase(
        repository=exec_repo,
        engine=exec_engine,
        logger=logger,
    )
    app_state["manage_queue"] = ManageQueueUseCase(
        queue=queue,
        logger=logger,
    )
    app_state["validate_safety"] = ValidateSafetyUseCase(
        safety_layer=safety_layer,
        logger=logger,
    )
    app_state["query_logs"] = QueryLogsUseCase(
        repository=log_repo,
    )

    await logger.log(
        level=__import__("src.domain.entities.activity_log_entry").LogLevel.INFO,
        category=__import__("src.domain.entities.activity_log_entry").LogCategory.SYSTEM,
        message="Mizan Computer Engine API started",
        details={"version": settings.app_version},
    )

    yield

    # Shutdown
    await logger.close()


def create_app() -> FastAPI:
    """Create FastAPI application."""
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Mizan Phase 3 - Computer Interaction Engine API",
        lifespan=lifespan,
    )

    # CORS middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Include routers
    app.include_router(applications.router, prefix="/api/v1/applications", tags=["applications"])
    app.include_router(windows.router, prefix="/api/v1/windows", tags=["windows"])
    app.include_router(executions.router, prefix="/api/v1/executions", tags=["executions"])
    app.include_router(queue_router.router, prefix="/api/v1/queue", tags=["queue"])
    app.include_router(safety.router, prefix="/api/v1/safety", tags=["safety"])
    app.include_router(logs.router, prefix="/api/v1/logs", tags=["logs"])

    @app.get("/health")
    async def health_check():
        return {"status": "healthy", "version": settings.app_version}

    @app.get("/")
    async def root():
        return {
            "name": settings.app_name,
            "version": settings.app_version,
            "phase": "Phase 3 - Computer Interaction Engine",
        }

    return app


app = create_app()
