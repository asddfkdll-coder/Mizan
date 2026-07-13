# Mizan Phase 3 - Architecture Document

## Overview

The Computer Interaction Engine (Phase 3) is the bridge between Mizan's AI layers and the operating system. It provides controlled, safe, and monitored access to applications and the desktop environment.

## Architecture Principles

- **Clean Architecture**: Dependencies point inward only
- **SOLID Principles**: Single responsibility, open/closed, Liskov substitution, interface segregation, dependency inversion
- **Domain-Driven Design**: Ubiquitous language, bounded contexts, aggregate roots
- **Modular Design**: Plugin-ready architecture
- **Event-Driven**: Asynchronous communication via events
- **Dependency Injection**: Constructor injection throughout

## Layer Structure

```
+-------------------------------+
|      Interface Layer          |  API (FastAPI), CLI, Webhooks
+-------------------------------+
|      Application Layer        |  Use Cases, DTOs, Services
+-------------------------------+
|      Domain Layer             |  Entities, Value Objects, Events
|                               |  Repositories (interfaces), Services
+-------------------------------+
|      Infrastructure Layer     |  Config, Logging, Event Bus
|                               |  Persistence, Safety, Window Mgmt
|                               |  Application Mgmt, Execution, Queue
+-------------------------------+
```

## Module Descriptions

### Domain Layer
- **Entities**: ManagedApplication, Window, Execution, ExecutionStep, QueueItem, SafetyRule, ActivityLogEntry
- **Value Objects**: OperationId, WindowId, ProcessId, ExecutionId, ScreenRegion, Coordinates, ApplicationPath
- **Events**: ExecutionStarted, ExecutionCompleted, ExecutionFailed, ApplicationLaunched, WindowFocused
- **Exceptions**: ExecutionError, SafetyViolationError, QueueError, ApplicationError
- **Services**: ExecutionPlanner, SafetyValidator, DependencyResolver (interfaces)
- **Repositories**: ExecutionRepository, WindowRepository, ApplicationRepository, ActivityLogRepository, SafetyRuleRepository (interfaces)

### Application Layer
- **Use Cases**: ManageApplications, ManageWindows, ExecuteWorkflow, ManageQueue, ValidateSafety, QueryLogs
- **DTOs**: ExecutionDTO, ApplicationDTO, WindowDTO, QueueItemDTO, ActivityLogEntryDTO

### Infrastructure Layer
- **Config**: Pydantic-based settings management
- **Logging**: Structured logging with structlog
- **Event Bus**: In-memory async event bus
- **Persistence**: In-memory repository implementations
- **Safety Layer**: Pattern-based safety rule engine
- **Window Management**: Windows/Linux window managers
- **Application Management**: Process lifecycle management
- **Execution Engine**: Step-by-step action executor with retry
- **Queue**: Priority queue with dependency resolution
- **Activity Logger**: Centralized audit logging

## Component Diagram

```
[User/AI Layer]
       |
[API/CLI Interface]
       |
[Use Cases] ---> [DTOs]
       |
[Domain Services] <---> [Repositories]
       |                       |
[Infrastructure] <------------+
       |
   [OS/Apps]
```

## Data Flow

1. Request enters through Interface Layer (API/CLI)
2. Use Case validates and transforms input to domain objects
3. Domain objects processed through services
4. Infrastructure executes against OS
5. Results flow back through layers
6. Events published for async processing
7. Activity logged throughout

## Key Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Language | Python 3.12+ | Rich automation ecosystem |
| Architecture | Clean + DDD | Maintainability, testability |
| API Framework | FastAPI | Async native, auto-docs |
| Logging | structlog | Structured, JSON-ready |
| DI | Manual + dataclasses | Simplicity, no framework needed |
| Queue | In-memory heap | Speed, sufficient for Phase 3 |
| Safety | Pattern matching | Flexible, performant |
