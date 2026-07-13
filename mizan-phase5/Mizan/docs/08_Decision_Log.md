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

(End of log)
