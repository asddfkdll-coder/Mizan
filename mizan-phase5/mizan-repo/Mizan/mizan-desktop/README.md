# Mizan Desktop - Phase 4

## Desktop Core Platform & Enterprise Infrastructure

Mizan Desktop is the enterprise-grade desktop application module for the Mizan Autonomous AI Accountant Platform. Built with Python 3.12+ and PyQt6, it provides a complete desktop infrastructure supporting offline-first operation, enterprise authentication, plugin architecture, and comprehensive administration capabilities.

## Architecture

- **Clean Architecture** with DDD principles
- **Layered Architecture**: Presentation, Application, Domain, Infrastructure
- **Modular Architecture** with plugin support
- **Dependency Injection** throughout
- **Offline-First** with TiDB/MySQL sync capability

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Desktop UI | PyQt6 |
| Database ORM | SQLAlchemy 2.0 + Alembic |
| Online Database | TiDB/MySQL |
| Offline Database | SQLite |
| Configuration | Pydantic + YAML |
| Logging | structlog + JSON |
| Security | bcrypt + PyJWT |
| Testing | pytest + coverage |

## Project Structure

```
mizan-desktop/
├── src/mizan_desktop/
│   ├── core/
│   │   ├── application/         # DI Container, Settings Service
│   │   ├── bootstrap/           # Application Bootstrap
│   │   └── services/            # Core Services
│   ├── domain/
│   │   ├── exceptions.py        # Exception Hierarchy
│   │   ├── events.py            # Event System
│   │   └── value_objects.py     # Value Objects
│   ├── infrastructure/
│   │   ├── database/
│   │   │   ├── connection/      # Connection Manager
│   │   │   ├── models/          # SQLAlchemy Models
│   │   │   ├── repositories/    # Repository Pattern
│   │   │   └── migrations/      # Alembic Migrations
│   │   ├── security/            # Auth & User Services
│   │   ├── logging/             # Logging Service
│   │   ├── config/              # Configuration Service
│   │   └── plugins/             # Plugin Manager
│   ├── presentation/
│   │   └── views/               # PyQt6 Views
│   └── interfaces/
│       └── cli/                 # CLI Interface
├── tests/
│   ├── unit/                    # Unit Tests
│   └── integration/             # Integration Tests
└── docs/                        # Documentation
```

## Quick Start

```bash
# Install dependencies
cd mizan-desktop
pip install -e ".[dev]"

# Run the application
python -m mizan_desktop

# Or use the CLI entry point
mizan-desktop

# Run tests
pytest

# Run with coverage
pytest --cov=src/mizan_desktop --cov-report=html
```

## Configuration

Configuration is loaded from multiple layers (highest priority first):

1. Runtime overrides
2. Environment variables (`MIZAN_*`)
3. User config file (`~/.mizan/desktop/config.yaml`)
4. Default configuration

### Environment Profiles

```bash
# Development
mizan-desktop --profile development

# Testing
mizan-desktop --profile testing

# Production
mizan-desktop --profile production
```

## Modules Implemented

### Module 1: Desktop Application Structure
- Application Bootstrap & Lifecycle
- Window Manager & Navigation
- Dialog Manager & Theme Manager
- Resource Manager & Localization Layer
- Application State & Services

### Module 2: Database Layer
- Multi-database support (SQLite offline, TiDB/MySQL online)
- Repository Pattern with Unit of Work
- Alembic Migration System
- Connection Pooling & Health Monitoring

### Module 3: Identity & Authentication
- Password-based authentication with bcrypt
- RBAC (Role-Based Access Control)
- Account lockout protection
- Session management
- Password policy enforcement
- Audit logging

### Module 4: User Management
- User CRUD operations
- Role & Permission management
- User Groups
- Profile & Preferences
- Account lifecycle (activate, deactivate, lock, unlock)

### Module 5: Application Settings
- Multi-category settings (General, Security, AI, Database, etc.)
- Database persistence with file fallback
- Settings import/export
- Reset to defaults

### Module 6: Administration Panel
- Dashboard with system overview
- User Management view
- Roles & Permissions view
- Database Status view
- Plugin Manager view

### Module 7: Logging System
- Category-based logging (app, security, audit, performance, etc.)
- Log rotation and search
- Real-time log streaming
- Crash report collection

### Module 8: Configuration Layer
- Multi-layer configuration loading
- Environment profiles
- Encrypted sensitive values
- Configuration versioning and backup

### Module 9: Plugin Infrastructure
- Plugin discovery and loading
- Plugin registry
- Lifecycle management
- Dependency resolution
- Extension points and hooks

## License

Proprietary - Mizan Technologies
