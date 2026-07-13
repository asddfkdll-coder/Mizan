# Architecture Update - Phase 2

## Accounting Intelligence Engine

---

## Overview

Phase 2 introduces the **Accounting Intelligence Engine** - a core component that receives structured accounting objects from Phase 1 (Conversation Engine) and transforms them into validated, traceable accounting transactions.

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    MIZAN SYSTEM ARCHITECTURE                 │
│                                                              │
│  ┌──────────────┐     ┌──────────────┐     ┌──────────────┐ │
│  │   PHASE 0    │────▶│   PHASE 1    │────▶│   PHASE 2    │ │
│  │  Foundation  │     │ Conversation │     │  Accounting  │ │
│  │              │     │   Engine     │     │   Engine     │ │
│  └──────────────┘     └──────────────┘     └──────────────┘ │
│                         Chat + NLP            Intelligence    │
│                                                              │
│  ┌──────────────┐     ┌──────────────┐     ┌──────────────┐ │
│  │   PHASE 3    │     │   PHASE 4    │     │   PHASE 5    │ │
│  │   Computer   │     │   Program    │     │  Autonomous  │ │
│  │   Control    │     │  Integration │     │   Execution  │ │
│  └──────────────┘     └──────────────┘     └──────────────┘ │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

## Phase 2 Component Diagram

```
┌────────────────────────────────────────────────────────────────────┐
│                     ACCOUNTING INTELLIGENCE ENGINE                  │
│                                                                     │
│  Input: StructuredOperation (from Phase 1)                          │
│                                                                     │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐             │
│  │  Classifier  │─▶│   Account    │─▶│   Amount     │             │
│  │              │  │   Mapper     │  │  Calculator  │             │
│  └──────────────┘  └──────────────┘  └──────────────┘             │
│         │                   │                   │                   │
│         ▼                   ▼                   ▼                   │
│  ┌──────────────────────────────────────────────────┐              │
│  │              TRANSACTION BUILDER                  │              │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────────┐   │              │
│  │  │  Debit   │  │  Credit  │  │     Tax      │   │              │
│  │  │  Entry   │  │  Entry   │  │   Entry      │   │              │
│  │  └──────────┘  └──────────┘  └──────────────┘   │              │
│  └──────────────────────────────────────────────────┘              │
│                              │                                      │
│                              ▼                                      │
│  ┌──────────────────────────────────────────────────┐              │
│  │              VALIDATION ENGINE                    │              │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────────┐   │              │
│  │  │ Balance  │  │  Rules   │  │   Accounts   │   │              │
│  │  │  Check   │  │  Engine  │  │   Valid      │   │              │
│  │  └──────────┘  └──────────┘  └──────────────┘   │              │
│  └──────────────────────────────────────────────────┘              │
│                              │                                      │
│                              ▼                                      │
│  ┌──────────────────────────────────────────────────┐              │
│  │            CONFLICT DETECTOR                      │              │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────────┐   │              │
│  │  │Duplicate │  │  Amount  │  │    Party     │   │              │
│  │  │   Check  │  │ Mismatch │  │  Mismatch    │   │              │
│  │  └──────────┘  └──────────┘  └──────────────┘   │              │
│  └──────────────────────────────────────────────────┘              │
│                              │                                      │
│                              ▼                                      │
│  ┌──────────────────────────────────────────────────┐              │
│  │            DECISION TRACER                        │              │
│  │  Records every decision with reasoning            │              │
│  └──────────────────────────────────────────────────┘              │
│                                                                     │
│  Output: AccountingTransaction                                      │
└────────────────────────────────────────────────────────────────────┘
```

## Data Flow

1. **Input**: `StructuredOperation` from Phase 1
2. **Classification**: Determine operation complexity (simple/compound)
3. **Account Mapping**: Match to Chart of Accounts based on type + context
4. **Amount Calculation**: Compute base, tax, and total amounts
5. **Entry Building**: Create double-entry bookkeeping records
6. **Validation**: Check balance, accounts, rules compliance
7. **Conflict Detection**: Find duplicates, mismatches, anomalies
8. **Decision Tracing**: Record every decision with reasoning
9. **Output**: `AccountingTransaction` with full audit trail

## Key Design Decisions

### 1. Separation of Concerns
- **Accounting Logic** is separated from **AI Logic**
- Rules are explicit and auditable
- No "black box" decisions

### 2. Decision Traceability
- Every decision is recorded with:
  - Timestamp
  - Input data
  - Output result
  - Human-readable reasoning
  - Rule applied
  - Confidence level

### 3. Backward Compatibility
- Phase 2 does not modify Phase 1 code
- Phase 1 output is the input to Phase 2
- Both phases can operate independently

### 4. Extensibility
- New operation types can be added via rules
- New accounts can be added to Chart of Accounts
- New validation rules can be registered
- Language layer supports future i18n

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Engine | TypeScript |
| Rules | Declarative JSON/TS |
| Validation | Functional validators |
| Storage | MySQL via Drizzle ORM |
| API | tRPC + Hono |
| Frontend | React + shadcn/ui |

## Files Added in Phase 2

### Core Engine
- `api/core/accounting/accounting-engine.ts` - Main engine
- `api/core/accounting/types.ts` - Type definitions
- `api/core/accounting/rules/accounting-rules.ts` - All rules
- `api/core/accounting/conflict-detector.ts` - Conflict detection
- `api/core/accounting/validation-engine.ts` - Validation
- `api/core/accounting/decision-tracer.ts` - Decision tracing
- `api/core/accounting/chart-of-accounts.ts` - COA manager

### API Layer
- `api/routers/accounting-engine-router.ts` - tRPC router

### Frontend
- `src/pages/AccountingEnginePage.tsx` - Dashboard page

### Tests
- `api/core/accounting/__tests__/accounting-engine.test.ts`
- `api/core/accounting/__tests__/accounting-rules.test.ts`
- `api/core/accounting/__tests__/arabic-scenarios.test.ts`

### Documentation
- `docs/phase2/ARCHITECTURE.md`
- `docs/phase2/API.md`
- `docs/phase2/SEQUENCE.md`

## Integration Points

### With Phase 1
- Receives `StructuredOperation` from `conversation-engine.ts`
- Uses `OperationType`, `ExtractedAmount`, `ExtractedParty` types

### With Database
- Saves transactions via `accountingRouter`
- Reads entities for conflict detection
- Writes audit logs

### With Phase 3 (Future)
- Will receive approved `AccountingTransaction` objects
- Will execute them in accounting software
- Will report execution status back

## Performance Considerations

- Engine processing time: < 100ms per transaction
- Validation is synchronous and fast
- Conflict detection queries are optimized
- Decision traces are stored as JSON

## Security Considerations

- All mutations require authentication
- Audit logs record every action
- Transaction approval requires explicit user action
- No automatic execution in accounting software
