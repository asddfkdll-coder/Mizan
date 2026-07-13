# 05 - API Changes

## New Routers

### conversation (tRPC router)
| Endpoint | Type | Input | Output |
|----------|------|-------|--------|
| create | mutation | `{ userId, title?, languageDetected?, metadata? }` | Conversation |
| getById | query | `{ id }` | Conversation + messages |
| list | query | `{ userId, status?, limit?, offset? }` | Conversation[] |
| update | mutation | `{ id, title?, status?, metadata? }` | Conversation |
| delete | mutation | `{ id }` | `{ success }` |
| stats | query | `{ userId }` | `{ total, active }` |

### message (tRPC router)
| Endpoint | Type | Input | Output |
|----------|------|-------|--------|
| send | mutation | `{ conversationId, userId, content, metadata? }` | `{ userMessage, assistantMessage, processingTimeMs }` |
| list | query | `{ conversationId, limit?, offset? }` | Message[] |
| getById | query | `{ id }` | Message \| null |
| process | mutation | `{ content, context? }` | NLPResult |

### accounting (tRPC router)
| Endpoint | Type | Input | Output |
|----------|------|-------|--------|
| create | mutation | `{ conversationId, messageId, userId, operationType, amount?, ... }` | AccountingOperation |
| getById | query | `{ id }` | AccountingOperation + items |
| list | query | `{ userId, operationType?, status?, partyName?, fromDate?, toDate? }` | AccountingOperation[] |
| update | mutation | `{ id, amount?, partyName?, ... }` | AccountingOperation |
| approve | mutation | `{ id, userId, notes? }` | AccountingOperation |
| reject | mutation | `{ id, userId, notes? }` | AccountingOperation |
| addItem | mutation | `{ operationId, itemDescription, quantity?, ... }` | OperationItem |
| stats | query | `{ userId }` | `{ total, byType[], byStatus[] }` |

### entity (tRPC router)
| Endpoint | Type | Input | Output |
|----------|------|-------|--------|
| create | mutation | `{ userId, entityType, name, nameAliases?, code?, ... }` | AccountingEntity |
| getById | query | `{ id }` | AccountingEntity \| null |
| list | query | `{ userId, entityType?, search?, isActive?, limit?, offset? }` | AccountingEntity[] |
| update | mutation | `{ id, name?, phone?, ... }` | AccountingEntity |
| delete | mutation | `{ id }` | `{ success }` |
| search | query | `{ userId, query, entityType?, limit? }` | AccountingEntity[] |
| stats | query | `{ userId }` | `{ total, byType[] }` |

## Data Models

### StructuredOperation
```typescript
interface StructuredOperation {
  type: OperationType;           // expense, revenue, purchase, etc.
  status: "draft" | "pending_info" | "ready" | "approved" | "rejected";
  amount?: { value: number; currency: string; originalText: string };
  date?: { value: Date; originalText: string; isApproximate: boolean };
  party?: { name: string; type: PartyType };
  paymentMethod?: string;
  description?: string;
  debitAccount?: string;
  creditAccount?: string;
  missingFields: MissingField[];
  clarifyingQuestions: string[];
  confidence: number;
}
```

### NLPResult
```typescript
interface NLPResult {
  originalText: string;
  normalizedText: string;
  language: string;
  dialect?: string;
  intent: AccountingIntent;
  entities: ExtractedEntity[];
  amounts: ExtractedAmount[];
  dates: ExtractedDate[];
  parties: ExtractedParty[];
  missingFields: MissingField[];
  clarifyingQuestions: string[];
  operation: StructuredOperation;
  confidence: number;
  processingTimeMs: number;
}
```
