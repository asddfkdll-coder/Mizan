# API Changes - Phase 2

## New tRPC Router: `accountingEngine`

All endpoints are under the `accountingEngine` namespace.

---

## Endpoints

### 1. Process Operation

**Method**: `mutation`  
**Path**: `accountingEngine.process`

Transforms a structured operation into an accounting transaction.

**Input**:
```typescript
{
  operation: {
    type: "expense" | "revenue" | "purchase" | "sale" | "transfer" | ...,
    amount?: { value: number, currency: string, originalText?: string },
    date?: { value: string | Date, originalText: string, isApproximate?: boolean },
    party?: { name: string, type: "customer" | "vendor" | "employee" | "bank" | "cash" | "other" },
    paymentMethod?: string,
    description?: string,
    reference?: string,
    taxInfo?: Record<string, unknown>,
    items?: Array<{ description, quantity, unitPrice?, totalAmount? }>,
    // ... and more
  },
  conversationId?: number,
  messageId?: number,
  userId?: number,
  context?: Record<string, unknown>
}
```

**Output**:
```typescript
{
  transaction: AccountingTransaction,
  missingDataRequests: MissingDataRequest[],
  conflicts: Conflict[],
  suggestedActions: SuggestedAction[],
  processingTimeMs: number,
  readyForApproval: boolean
}
```

---

### 2. Validate Transaction

**Method**: `mutation`  
**Path**: `accountingEngine.validate`

Validates transaction entries against accounting rules.

**Input**:
```typescript
{
  entries: Array<{ accountCode: string, entryType: "debit" | "credit", amount: number }>,
  operation: { type: string, amount?: { value: number, currency: string }, ... }
}
```

**Output**:
```typescript
{
  isValid: boolean,
  canProceed: boolean,
  issues: ValidationIssue[],
  errors: ValidationIssue[],
  warnings: ValidationIssue[],
  infos: ValidationIssue[],
  checkedAt: string,
  checkedBy: string,
  summary: string
}
```

---

### 3. Check Ready for Approval

**Method**: `mutation`  
**Path**: `accountingEngine.checkReady`

Checks if a transaction is ready for approval.

**Input**:
```typescript
{
  entries: Array<{ accountCode: string, entryType: "debit" | "credit", amount: number }>,
  operation: { type: string, amount?: { value: number } }
}
```

**Output**:
```typescript
{
  ready: boolean,
  reasons: string[]
}
```

---

### 4. Detect Conflicts

**Method**: `mutation`  
**Path**: `accountingEngine.detectConflicts`

Detects conflicts and anomalies in a transaction.

**Input**:
```typescript
{
  operation: Record<string, unknown>,
  entries: Array<{ accountCode: string, entryType: "debit" | "credit", amount: number }>,
  previousTransactions?: Array<{ id, reference, amount, transactionDate, partyName? }>,
  existingEntities?: Array<{ id, name, entityType, aliases? }>
}
```

**Output**:
```typescript
{
  conflicts: Conflict[],
  count: number
}
```

---

### 5. Get Chart of Accounts

**Method**: `query`  
**Path**: `accountingEngine.getChartOfAccounts`

Returns the full or filtered chart of accounts.

**Input** (optional):
```typescript
{
  category?: string,  // "assets" | "liabilities" | "equity" | "revenue" | "cogs" | "expenses"
  search?: string     // Search term
}
```

**Output**:
```typescript
Array<{
  code: string,
  nameAr: string,
  nameEn: string,
  category: string,
  subcategory: string,
  normalBalance: "debit" | "credit",
  isActive: boolean
}>
```

---

### 6. Get Account by Code

**Method**: `query`  
**Path**: `accountingEngine.getAccount`

**Input**:
```typescript
{ code: string }
```

**Output**:
```typescript
{
  code: string,
  nameAr: string,
  nameEn: string,
  category: string,
  normalBalance: "debit" | "credit"
} | null
```

---

### 7. Get Missing Fields

**Method**: `query`  
**Path**: `accountingEngine.getMissingFields`

Returns required/recommended fields for an operation type.

**Input**:
```typescript
{ operationType: string }
```

**Output**:
```typescript
{
  rules: Array<{ field: string, priority: "required" | "recommended" | "optional", question: string, example?: string }>,
  count: number
}
```

---

### 8. Save Transaction

**Method**: `mutation`  
**Path**: `accountingEngine.saveTransaction`

Saves a processed transaction to the database.

**Input**:
```typescript
{
  transaction: Record<string, unknown>,
  userId: number,
  conversationId?: number,
  messageId?: number
}
```

**Output**:
```typescript
AccountingOperation  // Saved record
```

---

### 9. Engine Status

**Method**: `query`  
**Path**: `accountingEngine.status`

Returns engine metadata.

**Output**:
```typescript
{
  engine: string,
  version: string,
  phase: string,
  status: string,
  features: string[],
  supportedOperations: string[],
  chartOfAccountsSize: number,
  rulesCount: number
}
```

---

## Types

### AccountingTransaction
```typescript
interface AccountingTransaction {
  id: string;
  operationType: OperationType;
  status: TransactionStatus;
  transactionDate: string;
  accountingPeriod: string;
  fiscalYear: string;
  reference: string;
  description: string;
  entries: TransactionEntry[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
  currency: string;
  partyType?: PartyType;
  partyName?: string;
  taxAmount?: number;
  taxRate?: number;
  category?: string;
  tags: string[];
  validationResult: ValidationResult;
  decisionTrace: DecisionTrace;
  createdAt: string;
  updatedAt: string;
}
```

### TransactionEntry
```typescript
interface TransactionEntry {
  id: string;
  accountCode: string;
  accountName: string;
  entryType: "debit" | "credit";
  amount: number;
  currency: string;
  description: string;
  reference?: string;
  lineNumber: number;
}
```

### Conflict
```typescript
interface Conflict {
  id: string;
  type: ConflictType;
  severity: "critical" | "high" | "medium" | "low";
  message: string;
  field: string;
  expectedValue?: unknown;
  actualValue?: unknown;
  suggestedResolution?: string;
  autoResolvable: boolean;
}
```

### DecisionTrace
```typescript
interface DecisionTrace {
  traceId: string;
  startedAt: string;
  completedAt: string;
  steps: DecisionStep[];
  finalDecision: string;
  overallConfidence: number;
  engineVersion: string;
}
```

## Error Handling

All endpoints return standard tRPC errors:

| Code | Meaning | Handling |
|------|---------|----------|
| `BAD_REQUEST` | Invalid input | Check input format |
| `INTERNAL_SERVER_ERROR` | Engine error | Retry or contact support |
| `NOT_FOUND` | Resource not found | Verify IDs |

## Rate Limits

- Process: 100 requests/minute per user
- Validate: 200 requests/minute per user
- Other: 300 requests/minute per user
