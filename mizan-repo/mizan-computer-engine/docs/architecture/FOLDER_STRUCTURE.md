# Mizan Phase 3 - Folder Structure

```
mizan-computer-engine/
├── src/
│   ├── domain/                    # Domain Layer
│   │   ├── entities/              # Business entities
│   │   │   ├── managed_application.py
│   │   │   ├── window.py
│   │   │   ├── execution.py
│   │   │   ├── execution_step.py
│   │   │   ├── queue_item.py
│   │   │   ├── safety_rule.py
│   │   │   └── activity_log_entry.py
│   │   ├── value_objects/         # Immutable value objects
│   │   │   ├── operation_id.py
│   │   │   ├── window_id.py
│   │   │   ├── process_id.py
│   │   │   ├── execution_id.py
│   │   │   ├── screen_region.py
│   │   │   ├── coordinates.py
│   │   │   └── application_path.py
│   │   ├── events/                # Domain events
│   │   │   ├── execution_events.py
│   │   │   ├── application_events.py
│   │   │   └── window_events.py
│   │   ├── exceptions/            # Domain exceptions
│   │   │   ├── execution_exceptions.py
│   │   │   ├── safety_exceptions.py
│   │   │   ├── queue_exceptions.py
│   │   │   └── application_exceptions.py
│   │   ├── services/              # Domain service interfaces
│   │   │   ├── execution_planner.py
│   │   │   ├── safety_validator.py
│   │   │   └── dependency_resolver.py
│   │   └── repositories/          # Repository interfaces
│   │       ├── execution_repository.py
│   │       ├── window_repository.py
│   │       ├── application_repository.py
│   │       ├── activity_log_repository.py
│   │       └── safety_rule_repository.py
│   │
│   ├── application/               # Application Layer
│   │   ├── dto/                   # Data Transfer Objects
│   │   │   ├── execution_dto.py
│   │   │   ├── application_dto.py
│   │   │   ├── window_dto.py
│   │   │   ├── queue_dto.py
│   │   │   └── log_dto.py
│   │   ├── use_cases/             # Business use cases
│   │   │   ├── manage_applications.py
│   │   │   ├── manage_windows.py
│   │   │   ├── execute_workflow.py
│   │   │   ├── manage_queue.py
│   │   │   ├── validate_safety.py
│   │   │   └── query_logs.py
│   │   ├── services/              # Application services
│   │   └── interfaces/            # Application interfaces
│   │
│   ├── infrastructure/            # Infrastructure Layer
│   │   ├── config/                # Configuration
│   │   │   └── settings.py
│   │   ├── logging/               # Logging infrastructure
│   │   │   └── logger_config.py
│   │   ├── event_bus/             # Event bus
│   │   │   └── event_bus.py
│   │   ├── persistence/           # Repository implementations
│   │   │   └── in_memory_repositories.py
│   │   ├── safety/                # Safety layer
│   │   │   └── safety_layer.py
│   │   ├── window_management/     # Window manager
│   │   │   └── window_manager.py
│   │   ├── application_management/# Application manager
│   │   │   └── application_manager.py
│   │   ├── execution/             # Execution engine
│   │   │   └── execution_engine.py
│   │   ├── queue/                 # Execution queue
│   │   │   └── execution_queue.py
│   │   └── activity_logger/       # Activity logger
│   │       └── activity_logger.py
│   │
│   └── interfaces/                # Interface Layer
│       ├── api/                   # FastAPI application
│       │   ├── main.py
│       │   └── routers/
│       │       ├── applications.py
│       │       ├── windows.py
│       │       ├── executions.py
│       │       ├── queue.py
│       │       ├── safety.py
│       │       └── logs.py
│       ├── cli/                   # CLI interface
│       │   └── cli.py
│       └── webhooks/              # Webhook handlers
│
├── tests/
│   ├── unit/                      # Unit tests
│   │   ├── domain/
│   │   │   ├── test_value_objects.py
│   │   │   ├── test_entities.py
│   │   │   └── test_exceptions.py
│   │   ├── application/
│   │   │   └── test_use_cases.py
│   │   └── infrastructure/
│   │       ├── test_repositories.py
│   │       ├── test_safety_layer.py
│   │       └── test_execution_queue.py
│   ├── integration/               # Integration tests
│   │   └── test_integration.py
│   ├── execution/                 # Execution tests
│   │   └── test_execution.py
│   └── regression/                # Regression tests
│       └── test_regression.py
│
├── docs/
│   ├── architecture/              # Architecture docs
│   │   ├── ARCHITECTURE.md
│   │   └── FOLDER_STRUCTURE.md
│   ├── api/                       # API documentation
│   │   └── API_DOCUMENTATION.md
│   ├── diagrams/                  # Diagrams
│   │   ├── SEQUENCE_DIAGRAMS.md
│   │   ├── EXECUTION_FLOW.md
│   │   └── ERROR_FLOW.md
│   ├── testing/                   # Testing docs
│   │   └── TESTING_STRATEGY.md
│   └── decisions/                 # Decision log
│       └── DECISION_LOG.md
│
├── config/                        # Configuration files
├── scripts/                       # Utility scripts
├── pyproject.toml                 # Project config
├── setup.py                       # Package setup
├── requirements.txt               # Dependencies
└── README.md                      # Project readme
```
