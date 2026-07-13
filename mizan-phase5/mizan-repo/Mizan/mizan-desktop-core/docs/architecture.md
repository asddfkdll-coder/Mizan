# Architecture overview for Mizan Desktop Core (Phase 4)

This document provides the high-level architecture for the Mizan Desktop Core skeleton added in Phase 4. It is intentionally concise and references the main design decisions placed in the repository Decision Log.

Key components
- Application Bootstrap & Lifecycle
- Core Managers (Window, Navigation, Dialog, Theme, Resource)
- Services (Background tasks, Task manager, Startup/Shutdown)
- Database Adapters (SQLAlchemy + UnitOfWork) with local offline cache (SQLite)
- Identity & RBAC layer (JWT validation, secure credential storage)
- Plugin Infrastructure (manifest, manager, sandbox)
- Logging & Observability (structured logging, forwarder)
- Configuration Layer (Pydantic-based loader & validator)

Integration
- The Desktop Core is an additive project that integrates with the existing TypeScript backend via authenticated HTTP APIs and shared DB/Queue where necessary. No schema changes or rewrites are performed in Phase 4 without documented decisions.

Security
- All secrets must be stored outside the repo (OS keyring / Vault). Plugins run in isolated processes. No OCR/Computer Vision or accounting execution logic is implemented here.
