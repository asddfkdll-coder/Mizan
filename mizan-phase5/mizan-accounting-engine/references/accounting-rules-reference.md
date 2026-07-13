# Accounting Rules Reference

## Account Mapping Rules

Rules follow priority order (highest first). First matching rule wins.

### Priority Levels
- `200+` - Specific description patterns (e.g., "إيجار" → rent account)
- `150` - Party type + operation type combinations
- `100` - Payment method + operation type combinations
- `0` - Default fallback

### Rule Structure
```typescript
{
  operationType: "expense",
  paymentMethod?: "cash" | "bank_transfer",  // optional filter
  partyType?: "vendor" | "employee",         // optional filter
  descriptionPattern?: /regex/,              // optional pattern
  debitAccount: "62001",                      // account code
  debitAccountName: "مصروف الإيجار",
  creditAccount: "11002",
  creditAccountName: "النقدية بالبنك",
  priority: 200,
  confidence: 0.95,
}
```

### Expense Account Mapping

| Description Pattern | Debit Account | Account Name |
|-------------------|--------------|--------------|
| إيجار/كراء | 62001 | مصروف الإيجار |
| كهرباء | 62002 | مصروف الكهرباء |
| مياه | 62003 | مصروف المياه |
| هاتف/إنترنت | 62004 | مصروف الهاتف والإنترنت |
| راتب/رواتب | 61001 | مصروف الرواتب |
| تأمين اجتماعي | 61002 | مصروف التأمين الاجتماعي |
| أوراق/قرطاسية | 65001 | مصروفات مكتبية |
| صيانة/إصلاح | 66001 | مصروف صيانة |
| تسويق/إعلان | 67001 | مصروف تسويق وإعلان |
| سفر/مواصلات | 67002 | مصروف سفر ومواصلات |
| بنك/فوائد | 64001/64002 | مصروف البنك/الفوائد |
| Default | 68001 | مصروفات عامة |

### Tax Rules

| Tax Type | Rate | Applies To |
|---------|------|-----------|
| VAT (القيمة المضافة) | 15% | sale, purchase, expense, revenue |
| Zakat (الزكاة) | 2.5% | tax operations |
| Withholding | 10% | contractor expenses |

### Validation Rules

| Code | Rule | Severity |
|------|------|----------|
| VAL-001 | Amount > 0 | Error |
| VAL-002 | Balanced entries | Error |
| VAL-003 | Valid account codes | Error |
| VAL-004 | Party specified | Warning |
| VAL-005 | Date specified | Info |
| VAL-006 | Description present | Info |
| VAL-007 | Valid currency | Warning |
| VAL-008 | Min 2 entries | Error |
| VAL-009 | Tax consistency | Warning |

## Chart of Accounts Structure

### Account Code Format
```
1xxxx - Assets (الأصول)
  11xxx - Current Assets
  12xxx - Receivables
  13xxx - Inventory
  15xxx - Fixed Assets
2xxxx - Liabilities (الخصوم)
  21xxx - Payables
  22xxx - Short-term Debt
  23xxx - Tax Liabilities
3xxxx - Equity (حقوق الملكية)
4xxxx - Revenue (الإيرادات)
5xxxx - Cost of Sales (تكلفة المبيعات)
6xxxx - Operating Expenses (المصروفات التشغيلية)
7xxxx - Tax Expenses (مصروفات الضريبة)
9xxxx - Subsidiary Accounts (حسابات تفصيلية)
```
