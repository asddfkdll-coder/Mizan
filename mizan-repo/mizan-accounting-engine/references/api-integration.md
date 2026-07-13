# API Integration Guide

## tRPC Router Setup

```typescript
// In your router.ts
import { accountingEngineRouter } from "./routers/accounting-engine-router";

export const appRouter = createRouter({
  // ... other routers
  accountingEngine: accountingEngineRouter,
});
```

## Frontend Usage

### React Hook Example

```typescript
import { trpc } from "@/providers/trpc";

function useAccountingEngine() {
  const processMutation = trpc.accountingEngine.process.useMutation();
  const validateMutation = trpc.accountingEngine.validate.useMutation();
  const { data: status } = trpc.accountingEngine.status.useQuery();

  const processOperation = async (operation: StructuredOperation) => {
    const result = await processMutation.mutateAsync({
      operation,
      userId: 1,
    });
    return result;
  };

  return { processOperation, validateMutation, status };
}
```

### Processing an Arabic Expense

```typescript
const result = await processOperation({
  type: "expense",
  amount: { value: 5000, currency: "SAR", originalText: "خمسة آلاف ريال" },
  party: { name: "شركة الكهرباء", type: "vendor" },
  paymentMethod: "cash",
  description: "فاتورة كهرباء يناير 2024",
  reference: "ELEC-2024-001",
});

// Check results
if (result.transaction.isBalanced) {
  console.log("✅ Transaction is balanced");
}

if (result.conflicts.length > 0) {
  console.warn("⚠️ Conflicts detected:", result.conflicts);
}

if (result.missingDataRequests.length > 0) {
  console.log("❓ Missing data:", result.missingDataRequests);
}

// View decision trace
console.log(result.transaction.decisionTrace.steps);
```

## Backend Integration

### Direct Engine Usage

```typescript
import { AccountingEngine } from "./core/accounting/accounting-engine";

const engine = new AccountingEngine();

const result = await engine.process({
  structuredOperation: {
    type: "expense",
    amount: { value: 5000, currency: "SAR" },
    party: { name: "مورد", type: "vendor" },
    paymentMethod: "cash",
    description: "مصروفات تشغيلية",
  },
  userId: 1,
});
```

### With Conflict Detection Context

```typescript
const result = await engine.process({
  structuredOperation: { ... },
  existingTransactions: [
    { id: 1, reference: "TXN-001", amount: "5000", transactionDate: new Date(), partyName: "مورد" },
  ],
  existingEntities: [
    { id: 1, name: "شركة الكهرباء", entityType: "vendor", aliases: ["كهرباء"] },
  ],
});
```
