# Software Design Document
## Mizan Phase 1: Conversation Intelligence Engine

### System Overview
The Conversation Intelligence Engine (CIE) is the first functional module of the Mizan autonomous AI accountant. It converts natural Arabic accounting conversations into structured, reviewable operations.

### Architecture Layers

```
┌─────────────────────────────────────────────────────────────┐
│                    PRESENTATION LAYER                        │
│  React + TypeScript + Tailwind CSS + shadcn/ui              │
│  ChatPage | ChatMessage | ChatInput | OperationPreview      │
├─────────────────────────────────────────────────────────────┤
│                    API LAYER                                 │
│  tRPC + Hono + Zod                                          │
│  conversation | message | accounting | entity               │
├─────────────────────────────────────────────────────────────┤
│                    INTELLIGENCE LAYER                        │
│  ConversationEngine                                         │
│  ├── ArabicNormalizer (text, numbers, currency, dialect)    │
│  ├── IntentClassifier (17 operation types)                  │
│  └── EntityExtractor (amounts, dates, parties, accounts)    │
├─────────────────────────────────────────────────────────────┤
│                    DATA LAYER                                │
│  Drizzle ORM + MySQL/TiDB                                   │
│  conversations | messages | operations | entities | audit   │
└─────────────────────────────────────────────────────────────┘
```

### Data Flow

```
User Input (Arabic)
    │
    ▼
ArabicNormalizer ──► Normalize text, convert digits
    │
    ▼
IntentClassifier ──► Detect operation type (17 types)
    │
    ▼
EntityExtractor ──► Extract amounts, dates, parties, accounts
    │
    ▼
ConversationEngine ──► Build StructuredOperation, detect missing fields
    │
    ▼
Response Builder ──► Generate Arabic response + clarifying questions
    │
    ▼
UI Display ──► Message bubble + OperationPreview card
```

### Module Dependencies

```
conversation-engine.ts
├── arabic-normalizer.ts (no deps)
├── intent-classifier.ts (uses normalizer)
├── entity-extractor.ts (uses normalizer)
└── accounting types

conversation-router.ts
├── middleware.ts
├── connection.ts
└── schema.ts (conversations, messages)

message-router.ts
├── conversation-engine.ts
├── middleware.ts
├── connection.ts
└── schema.ts (all tables)

accounting-router.ts
├── middleware.ts
├── connection.ts
└── schema.ts (accounting_operations, operation_items)

entity-router.ts
├── middleware.ts
├── connection.ts
└── schema.ts (accounting_entities)
```

### Key Design Patterns
1. **Strategy Pattern**: Each NLP module (normalizer, classifier, extractor) is independent
2. **Builder Pattern**: ConversationEngine builds StructuredOperation step by step
3. **Repository Pattern**: tRPC routers act as repositories for database tables
4. **Singleton per Session**: One ConversationEngine instance per conversation

### Arabic NLP Pipeline

```
Raw Arabic Text
    │
    ├──► Tashkeel removal ──► ( َ ِ ُ removed)
    ├──► Alef normalization ──► (أ، إ، آ → ا)
    ├──► Teh marbuta ──► (ة → ه)
    ├──► Digit conversion ──► (٠-٩ → 0-9)
    ├──► Whitespace cleanup
    │
    ▼
Normalized Text
    │
    ├──► Intent classification (regex patterns, weighted scoring)
    ├──► Amount extraction (digits, written, compound)
    ├──► Date extraction (relative, absolute, Arabic months)
    ├──► Party extraction (customer, vendor, employee, bank)
    ├──► Payment method detection
    └──► Account extraction
```

### Database Schema

```
users (from auth)
├── id (PK)
├── unionId, name, email, avatar, role
└── createdAt, updatedAt

conversations
├── id (PK)
├── userId (FK)
├── title, status
├── languageDetected, dialectDetected
├── confidenceScore, contextData, metadata
└── createdAt, updatedAt

messages
├── id (PK)
├── conversationId (FK)
├── role, content, originalText
├── intent, intentConfidence
├── entities, extractedData
├── missingFields, clarifyingQuestions
├── operationId, status, language, metadata
└── createdAt, updatedAt

accounting_operations
├── id (PK)
├── conversationId, messageId, userId
├── operationType, status
├── amount, currency, amountInWords
├── transactionDate, accountingPeriod, fiscalYear
├── partyType, partyName, partyId
├── debitAccount, creditAccount
├── description, reference, category, tags
├── rawExtraction, extractionConfidence
├── missingFields, missingFieldsResolved
├── reviewedBy, reviewedAt, approvalNotes
└── createdAt, updatedAt

operation_items
├── id (PK)
├── operationId (FK)
├── itemDescription, quantity, unitPrice
├── totalAmount, discount, taxRate
├── account, category, metadata
└── createdAt

accounting_entities
├── id (PK)
├── userId, entityType, name
├── nameAliases, code
├── phone, email, taxNumber, address
├── bankAccount, bankName
├── openingBalance, currentBalance
├── isActive, metadata
└── createdAt, updatedAt

audit_logs
├── id (PK)
├── userId, conversationId, messageId, operationId
├── action, severity, details
├── ipAddress, userAgent
└── createdAt

nlp_keywords
├── id (PK)
├── category, keyword, normalizedForm
├── language, dialect, confidence
├── context, isActive, usageCount
└── createdAt, updatedAt
```

### API Endpoints Summary

| Router | Endpoints | Purpose |
|--------|-----------|---------|
| conversation | 6 | Conversation CRUD + stats |
| message | 4 | Send/receive + NLP processing |
| accounting | 8 | Operation CRUD + approval + items |
| entity | 7 | Entity CRUD + search + stats |

### Performance Targets
- Message processing: < 3 seconds (target: < 1s)
- Intent classification: < 50ms
- Entity extraction: < 100ms
- Database query: < 50ms
- UI response: < 16ms (60fps)

### Security Considerations
- All inputs validated via Zod schemas
- No raw SQL — only Drizzle ORM
- Audit logging for all operations
- Input length limits (5000 chars max)
- tRPC provides type safety end-to-end
