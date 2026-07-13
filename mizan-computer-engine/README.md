# Mizan Computer Interaction Engine - Phase 3

## Overview

Phase 3 of the Mizan Autonomous AI Accountant Platform - the Computer Interaction Engine. This layer enables Mizan to safely interact with the operating system and accounting software through a controlled, monitored, and secure automation framework.

## Features

### Core Modules

| Module | Description | Status |
|--------|-------------|--------|
| Application Manager | Launch, close, and monitor programs | Complete |
| Window Manager | Detect, focus, and manage windows | Complete |
| Computer Action Engine | Execute commands with step verification | Complete |
| Execution Queue | Priority-based task scheduling | Complete |
| Safety Layer | Danger prevention and validation | Complete |
| Activity Logger | Full audit trail for all operations | Complete |

### Key Capabilities

- **Program Control**: Launch and terminate applications
- **Window Management**: List, focus, minimize, maximize, close windows
- **Action Execution**: Click, type, wait, launch, hotkey, scroll actions
- **Step Verification**: Each step validated before execution
- **Retry Logic**: Automatic retry with configurable limits
- **Safety Validation**: Pattern-based rule engine blocks dangerous operations
- **Queue Management**: Priority-based execution with dependency tracking
- **Full Logging**: Structured logging of all operations
- **Event System**: Async event-driven architecture
- **API Interface**: RESTful API with FastAPI
- **CLI Interface**: Command-line tool for management

## Architecture

```
+---------------------------------------------------+
|                 Interface Layer                    |
|        (FastAPI REST API + CLI Tool)              |
+---------------------------------------------------+
|               Application Layer                    |
|    (Use Cases: Application, Window, Execution      |
|     Queue, Safety, Logs)                           |
+---------------------------------------------------+
|                 Domain Layer                       |
|    (Entities, Value Objects, Events, Exceptions,   |
|     Repository Interfaces, Domain Services)        |
+---------------------------------------------------+
|              Infrastructure Layer                  |
|    (Config, Logging, Event Bus, Persistence,       |
|     Safety, Window Management, Application Mgmt,   |
|     Execution Engine, Queue, Activity Logger)      |
+---------------------------------------------------+
```

## Installation

### Prerequisites

- Python 3.12+
- pip

### Install

```bash
pip install -e .
# Or with development dependencies
pip install -e ".[dev]"
```

### Configuration

Create a `.env` file:

```env
APP_NAME=Mizan Computer Engine
ENVIRONMENT=development
LOG_LEVEL=INFO
QUEUE_MAX_SIZE=100
SAFETY_STRICT_MODE=true
```

## Usage

### Run API Server

```bash
mizan-computer api --host 0.0.0.0 --port 8765
```

Or with uvicorn:

```bash
uvicorn src.interfaces.api.main:app --reload
```

### CLI Commands

```bash
# Application management
mizan-computer app register notepad "C:\Windows\notepad.exe"
mizan-computer app launch notepad
mizan-computer app close notepad
mizan-computer app list

# Window management
mizan-computer window list
mizan-computer window focus "Untitled - Notepad"

# Execution management
mizan-computer execute create "my-workflow" -d "Description"
mizan-computer execute start <execution-id>
mizan-computer execute cancel <execution-id>

# Queue management
mizan-computer queue status
mizan-computer queue enqueue <execution-id> --priority high

# Safety validation
mizan-computer safety validate "type hello"
mizan-computer safety rules

# Log queries
mizan-computer logs level info
mizan-computer logs category execution
```

### Python API

```python
import asyncio
from src.infrastructure.persistence.in_memory_repositories import (
    InMemoryExecutionRepository,
    InMemoryApplicationRepository,
)
from src.infrastructure.logging.activity_logger import ActivityLogger
from src.infrastructure.application_management.application_manager import ApplicationManager
from src.infrastructure.execution.execution_engine import ExecutionEngine
from src.infrastructure.queue.execution_queue import ExecutionQueue
from src.infrastructure.safety.safety_layer import SafetyLayer
from src.infrastructure.event_bus.event_bus import InMemoryEventBus
from src.application.use_cases.manage_applications import ManageApplicationsUseCase
from src.application.use_cases.execute_workflow import ExecuteWorkflowUseCase

async def main():
    # Initialize infrastructure
    logger = ActivityLogger()
    event_bus = InMemoryEventBus()
    app_repo = InMemoryApplicationRepository()
    exec_repo = InMemoryExecutionRepository()
    app_mgr = ApplicationManager(logger=logger)
    exec_engine = ExecutionEngine(event_bus=event_bus, logger=logger)
    queue = ExecutionQueue(repository=exec_repo, max_size=100)
    safety = SafetyLayer()

    # Create use cases
    app_use_case = ManageApplicationsUseCase(
        repository=app_repo,
        manager=app_mgr,
        logger=logger,
    )
    exec_use_case = ExecuteWorkflowUseCase(
        repository=exec_repo,
        engine=exec_engine,
        logger=logger,
    )

    # Register and launch application
    await app_use_case.register("notepad", "C:\\Windows\\notepad.exe")
    status = await app_use_case.launch("notepad")
    print(f"Application status: {status.state}")

    # Create execution
    execution = await exec_use_case.create_execution(
        name="test-workflow",
        description="Test workflow",
    )
    print(f"Execution created: {execution.execution_id}")

asyncio.run(main())
```

## API Endpoints

### Health
- `GET /health` - Health check

### Applications
- `POST /api/v1/applications/register` - Register application
- `POST /api/v1/applications/{name}/launch` - Launch application
- `POST /api/v1/applications/{name}/close` - Close application
- `GET /api/v1/applications/{name}/status` - Get status
- `GET /api/v1/applications/` - List all

### Windows
- `GET /api/v1/windows/` - List windows
- `POST /api/v1/windows/{id}/focus` - Focus window
- `POST /api/v1/windows/{id}/minimize` - Minimize window
- `POST /api/v1/windows/{id}/maximize` - Maximize window
- `POST /api/v1/windows/{id}/close` - Close window
- `POST /api/v1/windows/refresh` - Refresh list

### Executions
- `POST /api/v1/executions/` - Create execution
- `POST /api/v1/executions/{id}/steps` - Add step
- `POST /api/v1/executions/{id}/start` - Start execution
- `POST /api/v1/executions/{id}/cancel` - Cancel execution
- `GET /api/v1/executions/{id}` - Get execution
- `GET /api/v1/executions/` - List executions

### Queue
- `POST /api/v1/queue/enqueue` - Enqueue item
- `POST /api/v1/queue/dequeue` - Dequeue item
- `POST /api/v1/queue/{id}/cancel` - Cancel item
- `GET /api/v1/queue/status` - Queue status
- `GET /api/v1/queue/` - List items

### Safety
- `POST /api/v1/safety/validate` - Validate action
- `GET /api/v1/safety/rules` - List rules
- `POST /api/v1/safety/rules` - Add rule

### Logs
- `GET /api/v1/logs/time-range` - Query by time range
- `GET /api/v1/logs/level/{level}` - Query by level
- `GET /api/v1/logs/category/{category}` - Query by category

## Testing

```bash
# Run all tests
pytest

# Run with coverage
pytest --cov=src --cov-report=html

# Run specific test types
pytest -m unit
pytest -m integration
pytest -m execution
pytest -m regression

# Run in parallel
pytest -n auto
```

## Safety

The Safety Layer blocks the following dangerous operations by default:

- System file deletion
- Disk formatting
- Registry editing
- Network disabling
- Critical process termination
- System shutdown/restart
- UAC/admin prompt interaction
- Database deletion

Custom rules can be added via the API.

## Project Structure

See `docs/architecture/FOLDER_STRUCTURE.md` for detailed structure.

## Documentation

- [Architecture](docs/architecture/ARCHITECTURE.md)
- [API Documentation](docs/api/API_DOCUMENTATION.md)
- [Sequence Diagrams](docs/diagrams/SEQUENCE_DIAGRAMS.md)
- [Execution Flow](docs/diagrams/EXECUTION_FLOW.md)
- [Error Flow](docs/diagrams/ERROR_FLOW.md)
- [Testing Strategy](docs/testing/TESTING_STRATEGY.md)
- [Decision Log](docs/decisions/DECISION_LOG.md)

## Compliance

### MTDS v1.0 Compliance

| Requirement | Status |
|-------------|--------|
| Python 3.12+ | Yes |
| Clean Architecture | Yes |
| SOLID Principles | Yes |
| Domain-Driven Design | Yes |
| Modular Design | Yes |
| Dependency Injection | Yes |
| Event-Driven | Yes |
| Unit Tests | Yes |
| Integration Tests | Yes |
| Structured Logging | Yes |
| No Hardcoded Values | Yes |
| i18n Ready | Yes |

### Phase 3 Exclusions (As Required)

| Exclusion | Status |
|-----------|--------|
| No OCR | Confirmed |
| No Computer Vision | Confirmed |
| No AI Screen Understanding | Confirmed |
| No Self-Learning | Confirmed |
| No Financial Decisions | Confirmed |

## License

MIT License - Part of the Mizan Project

## Version

3.0.0 - Phase 3 Computer Interaction Engine
