# 04 - Architecture Update

## Changes from Phase 0
Phase 1 implements the first functional layer of the Mizan architecture. No changes to the overall architecture were needed — the blueprint was followed exactly.

## New Modules

### Backend (api/)
```
api/
├── core/
│   ├── intelligence/
│   │   └── conversation-engine.ts    # Main orchestrator
│   ├── nlp/
│   │   ├── arabic-normalizer.ts      # Text normalization
│   │   ├── intent-classifier.ts      # Operation type detection
│   │   └── entity-extractor.ts       # Entity extraction
│   └── accounting/
│       └── operation-builder.ts      # (reserved for Phase 2)
├── routers/
│   ├── conversation-router.ts        # Conversation CRUD
│   ├── message-router.ts             # Message + NLP processing
│   ├── accounting-router.ts          # Operation CRUD + approval
│   └── entity-router.ts              # Entity management
└── types/
    └── accounting.ts                 # Shared type definitions
```

### Frontend (src/)
```
src/
├── components/
│   ├── chat/
│   │   ├── ChatMessage.tsx           # Message bubble
│   │   ├── ChatInput.tsx             # Input with textarea
│   │   └── ConversationSidebar.tsx   # Conversation list
│   └── accounting/
│       └── OperationPreview.tsx      # Operation card
├── pages/
│   └── ChatPage.tsx                  # Main chat interface
└── types/
    └── chat.ts                       # Frontend types
```

### Database (db/)
```
New tables:
- conversations          # Chat sessions
- messages               # Individual messages
- accounting_operations  # Structured operations
- operation_items        # Line items
- accounting_entities    # Customers/vendors/accounts
- audit_logs             # Audit trail
- nlp_keywords           # NLP keyword dictionary
```

## Design Decisions

### 1. Why Separate NLP Modules?
Each NLP function (normalization, classification, extraction) is independent. This allows:
- Testing each module in isolation
- Replacing modules without affecting others
- Future language packs to plug in seamlessly

### 2. Why tRPC over REST?
- End-to-end type safety
- Automatic API contract generation
- No need to maintain separate OpenAPI specs
- Fits naturally with React Query

### 3. Why MySQL JSON columns?
- Flexible schema for NLP extracted data
- No need for complex migrations when adding fields
- Supports the dynamic nature of conversation context

### 4. Why No LLM in Phase 1?
- Phase 1 proves core NLP can work with rule-based + pattern matching
- Keeps response time < 3 seconds without API calls
- Reduces cost and external dependencies
- LLM integration planned for Phase 2

---

## Phase 4: Desktop Core Platform & Enterprise Infrastructure

### New Module: mizan-desktop/

Phase 4 adds a complete desktop application module (`mizan-desktop/`) alongside the existing webapp (`app/`). This module is built with Python 3.12+ and PyQt6, following Clean Architecture with DDD principles.

```
mizan-desktop/
src/mizan_desktop/
├── core/
│   ├── application/
│   │   ├── container.py              # DI Container (Service Locator)
│   │   └── services/
│   │       └── settings_service.py   # Settings management
│   ├── bootstrap/
│   │   └── bootstrap.py              # 9-step bootstrap sequence
│   └── services/
├── domain/
│   ├── exceptions.py                 # Complete exception hierarchy
│   ├── events.py                     # Event-driven architecture
│   └── value_objects.py              # Value objects and enums
├── infrastructure/
│   ├── database/
│   │   ├── connection/               # SQLite + TiDB/MySQL support
│   │   ├── models/                   # SQLAlchemy models
│   │   ├── repositories/             # Repository Pattern + UoW
│   │   └── migrations/               # Alembic migration manager
│   ├── security/
│   │   ├── auth_service.py           # Authentication + RBAC
│   │   └── user_service.py           # User management
│   ├── logging/
│   │   └── log_service.py            # Category-based logging
│   ├── config/
│   │   └── config_service.py         # Multi-layer configuration
│   └── plugins/
│       └── plugin_manager.py         # Plugin infrastructure
└── presentation/
    └── views/
        ├── main/
        │   └── main_window.py        # PyQt6 main window
        ├── dashboard/
        │   └── dashboard_view.py     # Admin dashboard
        ├── users/
        │   └── user_management_view.py
        ├── settings/
        │   └── settings_view.py
        ├── logs/
        │   └── log_view.py
        └── admin/
            ├── roles_permissions_view.py
            ├── plugin_manager_view.py
            └── database_status_view.py
```

### Architecture Decisions

#### 1. Why Separate Desktop Module?
- Phase 4 requires Python 3.12+ desktop application
- Existing `app/` is a TypeScript webapp and must not be modified
- Clean separation allows independent development and deployment
- Desktop app can operate offline while webapp requires connectivity

#### 2. Why PyQt6?
- Most mature, enterprise-grade Python desktop framework
- Comprehensive widget set with RTL support for Arabic
- Cross-platform: Windows, Linux, macOS
- Strong documentation and community

#### 3. Why SQLAlchemy + SQLite for Offline-First?
- SQLite provides zero-configuration local storage
- SQLAlchemy abstraction allows seamless database switching
- Same codebase works offline (SQLite) and online (TiDB/MySQL)
- Alembic provides robust migration management

#### 4. Why Custom DI Container?
- Full control over service lifetimes (singleton, scoped, transient)
- No external dependency overhead
- Tailored to project's specific needs
- Simple and transparent

#### 5. Why Event-Driven Architecture?
- Loose coupling between modules
- Supports audit logging and real-time UI updates
- Enables plugin hook system
- Aligns with DDD best practices

### Database Schema (Desktop)

New tables for desktop infrastructure:
- `users` — Application users with status tracking
- `roles` — RBAC roles (system and custom)
- `permissions` — Granular permissions (resource:action)
- `groups` — User groups
- `user_roles` — User-role associations
- `role_permissions` — Role-permission associations
- `user_groups` — User-group associations
- `user_sessions` — Session tracking
- `access_history` — Login/logout history
- `audit_logs` — Comprehensive audit trail
- `app_settings` — Key-value settings storage
- `plugins` — Plugin registry

### Test Results
- **Unit Tests**: 96/96 passed (100%)
- **Integration Tests**: 23/23 passed (100%)
- **Coverage Target**: 80% minimum
