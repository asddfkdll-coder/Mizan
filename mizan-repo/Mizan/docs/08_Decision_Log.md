# 08 - Decision Log

## Decisions Made in Phase 1

### Decision 1: Rule-Based NLP Instead of LLM
- **Date**: 2026-07-12
- **Decision**: Use rule-based NLP (pattern matching) instead of LLM API calls
- **Reason**: Keep response time < 3 seconds, reduce external dependencies, lower cost
- **Consequence**: May require more maintenance as new patterns emerge
- **Future**: LLM integration planned for Phase 2 as enhancement layer

### Decision 2: TiDB/MySQL Instead of PostgreSQL
- **Date**: 2026-07-12
- **Decision**: Continue with TiDB (MySQL-compatible) from Phase 0
- **Reason**: Consistency with Phase 0, JSON column support, managed service
- **Consequence**: Some JSON operations limited compared to PostgreSQL

### Decision 3: JSON Columns for Extracted Data
- **Date**: 2026-07-12
- **Decision**: Use JSON columns for NLP extracted data and conversation context
- **Reason**: Flexibility for evolving data structures, no schema migrations needed
- **Consequence**: Reduced type safety at database level — mitigated by TypeScript interfaces

### Decision 4: Separate Conversation Engine Per Session
- **Date**: 2026-07-12
- **Decision**: Create isolated ConversationEngine instance per conversation
- **Reason**: Maintain context isolation, prevent cross-conversation data leakage
- **Consequence**: Slightly more memory usage

### Decision 5: Zod v4 for Validation
- **Date**: 2026-07-12
- **Decision**: Use Zod v4 (came with init) with record(key, value) syntax
- **Reason**: Type-safe validation, integrates with tRPC
- **Note**: z.record() syntax changed in v4 to require key type

### Decision 6: No Shadcn Components for Chat UI
- **Date**: 2026-07-12
- **Decision**: Build custom chat components instead of using shadcn defaults
- **Reason**: Chat UI requires specific layout (bubbles, RTL support, custom styling)
- **Consequence**: More custom code, but better UX for Arabic

### Decision 7: Operation Approval Workflow
- **Date**: 2026-07-12
- **Decision**: Implement approve/reject workflow even though no execution in Phase 1
- **Reason**: Prepares for Phase 2, builds user trust, maintains audit trail
- **Consequence**: Additional API endpoints and UI components

---

## Decisions for Phase 3 (Computer Interaction Layer)

### Decision 8: Implement Computer Interaction Layer as a separate Python 3.12+ service ("mizan-computer-agent")
- **Date**: 2026-07-12
- **Decision**: Implement the Phase 3 Computer Interaction Layer as an independent Python 3.12+ service placed under a new repository directory `mizan-computer-agent/` and packaged as a containerized microservice. The service will expose a minimal HTTP API (FastAPI) for command submission, status queries, and health checks and will communicate with the existing TypeScript backend via authenticated REST calls and a shared Execution Queue (initially in-process API + database-backed queue; Redis/AMQP optional later).

- **Reason / Constraints**:
  - MTDS v1.0 requires Python 3.12+ for core components of Phase 3. The existing codebase is TypeScript and must not be rewritten or broken. To satisfy both the repository continuity rules and MTDS, a separate Python service allows us to implement required OS-level interactions using Python's mature desktop/automation ecosystem while preserving the TypeScript application as the single source of truth.
  - Minimal change principle: avoid refactoring Phase 1/2 code. Integration will be achieved through well-defined API endpoints and queue contracts so TypeScript code only needs small adapters (API clients) rather than wholesale changes.

- **High-level design (minimal, backward-compatible)**:
  - New folder: `mizan-computer-agent/` (Python project)
  - Use FastAPI for a small REST surface:
    - POST /execute-job      -> submit ExecutionJob (AccountingTransaction payload reference)
    - GET  /jobs/{id}        -> job status and logs
    - POST /jobs/{id}/cancel -> cancel running job
    - GET  /health           -> liveness & readiness
  - Execution model inside Python service:
    - Application Manager: start/stop/check processes (platform: Windows first)
    - Window Manager: track windows via pywin32 (Windows API) abstractions (no OCR/CV)
    - Computer Action Engine: sequence steps, step-level success checks, retries
    - Execution Queue: manage concurrent jobs, priorities, retries, locks (SQLite or Redis as backing store)
    - Safety Layer: validate actions against a allowed-action whitelist; require explicit user approval flag before destructive actions (close app, uninstall, delete files)
    - Activity Logger: structured logs (JSON) with timestamps, durations, step ids, and result codes; persisted to local file + forwarded to main backend if requested
  - Security: authenticated API using JWT shared secret stored in `.env` and Vault (do not commit secrets). All actions require a signed request from the TypeScript backend or operator.

- **Compatibility guarantees**:
  - No changes to existing accounting engines or conversation engines are required to adopt Phase 3. The TypeScript backend may optionally call the new service via HTTP to request execution; until that integration is active, the rest of the system continues to work unchanged.
  - No existing files overwritten; new files are added under `mizan-computer-agent/` and documentation updates under `Mizan/docs/`.

- **Testing & Validation**:
  - Provide unit tests with pytest, integration tests that mock Windows APIs, and execution tests that run a safe dry-run mode (no actual process manipulation) to validate orchestration.
  - Include Failure Recovery Tests that simulate process crashes and network interruptions.

- **Next steps (implementation plan)**:
  1. Add this decision to the Decision Log (this file).
  2. Create repository skeleton `mizan-computer-agent/` containing: README (Arabic+English), pyproject.toml (Python 3.12), FastAPI bootstrap, CI workflow skeleton, tests/ directory, and docs/architecture.md describing components (Application Manager, Window Manager, Action Engine, Queue, Safety Layer, Logger).
  3. Implement core abstractions in incremental PRs: queue + API first (dry-run), then Application Manager + Window Manager (dry-run), then Action Engine with Safety enforcement, then logging and persistence. Keep each PR small and backward-compatible.

- **Risks & Mitigations**:
  - Risk: Introducing a Python service increases operational complexity. Mitigation: containerize, provide a single Docker image and a small Helm/compose file for local dev; use a single shared secret and strong auth; document runbook.
  - Risk: Cross-language integration bugs. Mitigation: keep API surface minimal and well-typed (JSON Schema / OpenAPI); add contract tests.
  - Risk: Violating "no screen recognition / OCR" rule. Mitigation: Implementation will explicitly exclude OCR and CV modules; document prohibited modules and include checks in CI.

- **Decision Owner**: Phase 3 Implementation Team (documented in 10_Handover_Document.md)

---

---

## Decisions for Phase 4 (Desktop Core Platform & Enterprise Infrastructure)

### Decision 9: Create mizan-desktop as Separate Python Module
- **Date**: 2026-07-13
- **Decision**: Build Phase 4 as a new standalone Python 3.12+ module `mizan-desktop/` that operates alongside the existing webapp (`app/`). The desktop app uses PyQt6 for the UI framework.
- **Reason**: Phase 4 requires a Desktop Application with Python 3.12+ per project specifications. The existing `app/` is a webapp (React + TypeScript) and must not be modified. A separate module maintains clean separation of concerns.
- **Consequence**: Two application interfaces exist (web + desktop), but they share the same database layer and business logic.

### Decision 10: Use PyQt6 as Desktop UI Framework
- **Date**: 2026-07-13
- **Decision**: Use PyQt6 as the desktop UI framework over alternatives (CustomTkinter, Kivy, Tauri).
- **Reason**: PyQt6 is the most mature, enterprise-grade desktop framework for Python. It provides comprehensive widget set, strong RTL support for Arabic, mature documentation, and cross-platform compatibility (Windows, Linux, macOS).
- **Consequence**: LGPL licensing consideration; larger bundle size compared to lighter alternatives.

### Decision 11: SQLAlchemy + SQLite for Offline-First Database
- **Date**: 2026-07-13
- **Decision**: Use SQLAlchemy 2.0 as ORM with SQLite as the default offline database, with TiDB/MySQL support for online mode via ConnectionManager abstraction.
- **Reason**: Offline-First is a core requirement. SQLite provides zero-configuration local storage. SQLAlchemy's abstraction allows seamless switching between SQLite (offline) and TiDB/MySQL (online) through the same codebase.
- **Consequence**: Slight performance overhead of ORM abstraction; need for sync layer between offline and online databases in future phases.

### Decision 12: Clean Architecture with DDD for Desktop Module
- **Date**: 2026-07-13
- **Decision**: Apply Clean Architecture + DDD principles to the desktop module with clear layer separation: Presentation, Application, Domain, Infrastructure.
- **Reason**: Enterprise-grade maintainability, testability, and extensibility. Aligns with project architectural requirements. Facilitates plugin architecture and future AI module integration.
- **Consequence**: More initial boilerplate code; strict dependency direction must be enforced through code reviews.

### Decision 13: Manual Dependency Injection Container
- **Date**: 2026-07-13
- **Decision**: Implement a custom lightweight DI container (ServiceContainer) rather than using a third-party framework.
- **Reason**: Full control over service lifetimes (singleton, scoped, transient); no external dependency; tailored to the project's specific needs; simpler than frameworks like dependency-injector for our use case.
- **Consequence**: Manual wiring of services in bootstrap; no auto-discovery of dependencies.

### Decision 14: Event-Driven Architecture for Cross-Module Communication
- **Date**: 2026-07-13
- **Decision**: Implement an EventBus with publish/subscribe pattern for loose coupling between modules (auth events, settings changes, plugin lifecycle, etc.).
- **Reason**: Loose coupling between modules; supports audit logging and real-time UI updates; enables plugin hook system; aligns with DDD event-driven patterns.
- **Consequence**: Events are fire-and-forget; handlers must be idempotent; debugging event flows can be complex.

### Decision 15: Alembic for Database Migrations
- **Date**: 2026-07-13
- **Decision**: Use Alembic (SQLAlchemy's migration tool) for database schema versioning and migrations.
- **Reason**: Industry standard for SQLAlchemy-based projects; supports upgrade/downgrade; integrates well with CI/CD; auto-generation support.
- **Consequence**: Requires migration files to be committed; careful coordination needed for schema changes.

### Decision 16: No AI Features in Phase 4
- **Date**: 2026-07-13
- **Decision**: Phase 4 does not implement any AI functionality. Only infrastructure for future AI integration (settings, configuration, extension points) is provided.
- **Reason**: Phase 4 scope is strictly Desktop Core Platform & Enterprise Infrastructure. AI features are explicitly excluded per the Phase 4 requirements document.
- **Consequence**: AI settings are placeholder-only; actual AI integration will be Phase 5+.

---

(End of log)
