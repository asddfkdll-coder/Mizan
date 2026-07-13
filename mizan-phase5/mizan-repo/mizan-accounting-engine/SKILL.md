---
name: mizan-accounting-engine
description: Arabic accounting intelligence engine for the Mizan project. Processes structured accounting operations into validated double-entry transactions with decision tracing. Supports Saudi GAAP chart of accounts, VAT calculation, conflict detection, and full audit trails. Use when building accounting automation, generating journal entries, validating transactions, or integrating Arabic NLP with accounting systems. Triggers on accounting terms like expense, revenue, purchase, sale, transfer, loan, advance, salary, rent, invoice, discount, tax, deposit, withdrawal, and their Arabic equivalents.
---

# Mizan Accounting Intelligence Engine

Phase 2 of the Mizan project - transforms structured accounting operations into validated, traceable double-entry transactions.

## Quick Start

```typescript
import { AccountingEngine } from "./accounting-engine";

const engine = new AccountingEngine();
const result = await engine.process({
  structuredOperation: {
    type: "expense",
    amount: { value: 5000, currency: "SAR" },
    party: { name: "شركة الكهرباء", type: "vendor" },
    paymentMethod: "cash",
    description: "فاتورة كهرباء",
  },
  userId: 1,
});

// result.transaction - the generated transaction
// result.conflicts - any detected conflicts
// result.missingDataRequests - required missing fields
// result.decisionTrace - full audit trail
```

## Core Capabilities

| Capability | Description | Status |
|-----------|-------------|--------|
| Account Mapping | Maps operations to Chart of Accounts | ✅ |
| Tax Calculation | 15% VAT (Saudi), Zakat 2.5% | ✅ |
| Validation | Balance check, account validation | ✅ |
| Conflict Detection | Duplicates, mismatches, anomalies | ✅ |
| Decision Tracing | Full audit trail for every decision | ✅ |
| Missing Data Detection | Identifies required/recommended fields | ✅ |
| Chart of Accounts | 78 accounts (Saudi GAAP) | ✅ |

## Supported Operation Types

**Arabic terms recognized:**
- مصروفات (expense), إيرادات (revenue), مشتريات (purchase)
- مبيعات (sale), تحويل (transfer), ديون (debt)
- سلف (loan), عهدة (advance), مرتبات (salary)
- إيجار (rent), فاتورة (invoice), خصم (discount)
- ضريبة (tax), إيداع (deposit), سحب (withdrawal)

## Architecture

```
Input (StructuredOperation)
  → Classifier → Account Mapper → Amount Calculator
  → Entry Builder → Validator → Conflict Detector
  → Decision Tracer → Output (AccountingTransaction)
```

## Key Files

- `accounting-engine.ts` - Main engine class
- `rules/accounting-rules.ts` - All mapping, tax, validation rules
- `types.ts` - Type definitions + Chart of Accounts
- `conflict-detector.ts` - Conflict detection logic
- `validation-engine.ts` - Transaction validation
- `decision-tracer.ts` - Decision recording
- `chart-of-accounts.ts` - COA lookup utilities

## Rules Reference

See `references/accounting-rules-reference.md` for detailed rule documentation.

## API Integration

See `references/api-integration.md` for tRPC router documentation.
