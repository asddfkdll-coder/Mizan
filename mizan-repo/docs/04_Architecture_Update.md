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
