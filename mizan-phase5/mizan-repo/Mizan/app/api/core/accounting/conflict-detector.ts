// ============================================================
// Conflict Detection Engine
// Phase 2: Detects anomalies and conflicts in transactions
// ============================================================

import { randomUUID } from "crypto";
import type { Conflict, ConflictType } from "./types";
import type { StructuredOperation } from "../../types/accounting";

export interface ConflictDetectionContext {
  operation: StructuredOperation;
  entries: Array<{ accountCode: string; entryType: string; amount: number }>;
  existingTransactions?: Array<{
    id: number;
    reference: string;
    amount: string;
    transactionDate: Date;
    partyName?: string;
  }>;
  existingEntities?: Array<{
    id: number;
    name: string;
    entityType: string;
    aliases?: string[];
  }>;
}

/**
 * Detect conflicts and anomalies in an accounting transaction
 */
export function detectConflicts(context: ConflictDetectionContext): Conflict[] {
  const conflicts: Conflict[] = [];

  conflicts.push(...detectDuplicateTransactions(context));
  conflicts.push(...detectAmountMismatch(context));
  conflicts.push(...detectPartyMismatch(context));
  conflicts.push(...detectDateAnomalies(context));
  conflicts.push(...detectBalanceImbalance(context));
  conflicts.push(...detectAccountNotFound(context));
  conflicts.push(...detectTaxInconsistency(context));
  conflicts.push(...detectCurrencyMismatch(context));

  return conflicts;
}

// ═══════════════════════════════════════════════════════════
// Duplicate Transaction Detection
// ═══════════════════════════════════════════════════════════

function detectDuplicateTransactions(ctx: ConflictDetectionContext): Conflict[] {
  const conflicts: Conflict[] = [];
  const { operation, existingTransactions } = ctx;

  if (!existingTransactions || existingTransactions.length === 0) return conflicts;

  const currentAmount = operation.amount?.value || 0;
  const currentParty = operation.party?.name || "";
  const currentDate = operation.date?.value;

  for (const existing of existingTransactions) {
    const existingAmount = parseFloat(existing.amount);
    const amountDiff = Math.abs(currentAmount - existingAmount);
    const isSameParty = currentParty && existing.partyName &&
      (existing.partyName.includes(currentParty) || currentParty.includes(existing.partyName));

    // Check for same amount + same party + within 7 days
    if (amountDiff < 0.01 && isSameParty && currentDate) {
      const daysDiff = Math.abs(
        (new Date(existing.transactionDate).getTime() - new Date(currentDate).getTime()) / (1000 * 60 * 60 * 24)
      );
      if (daysDiff <= 7) {
        conflicts.push({
          id: randomUUID(),
          type: "duplicate_transaction",
          severity: "high",
          message: `معاملة مكررة محتملة: معاملة سابقة بنفس المبلغ ونفس الطرف (رقم: ${existing.reference})`,
          field: "transaction",
          expectedValue: "معاملة فريدة",
          actualValue: `مكررة مع ${existing.reference}`,
          suggestedResolution: "التحقق من أن هذه ليست معاملة مكرقة",
          autoResolvable: false,
        });
      }
    }

    // Check for exact reference match
    if (operation.reference && existing.reference === operation.reference) {
      conflicts.push({
        id: randomUUID(),
        type: "duplicate_transaction",
        severity: "critical",
        message: `رقم المرجع ${operation.reference} مستخدم بالفعل في معاملة سابقة`,
        field: "reference",
        suggestedResolution: "استخدام رقم مرجع مختلف",
        autoResolvable: true,
      });
    }
  }

  return conflicts;
}

// ═══════════════════════════════════════════════════════════
// Amount Mismatch Detection
// ═══════════════════════════════════════════════════════════

function detectAmountMismatch(ctx: ConflictDetectionContext): Conflict[] {
  const conflicts: Conflict[] = [];
  const { operation, entries } = ctx;

  const statedAmount = operation.amount?.value || 0;
  const totalDebits = entries
    .filter((e) => e.entryType === "debit")
    .reduce((sum, e) => sum + e.amount, 0);
  const totalCredits = entries
    .filter((e) => e.entryType === "credit")
    .reduce((sum, e) => sum + e.amount, 0);

  // Check if stated amount matches entry totals
  if (statedAmount > 0 && Math.abs(statedAmount - totalDebits) > 0.01 && Math.abs(statedAmount - totalCredits) > 0.01) {
    conflicts.push({
      id: randomUUID(),
      type: "amount_mismatch",
      severity: "high",
      message: `المبلغ المذكور (${statedAmount}) لا يتطابق مع مجموع القيود (${totalDebits})`,
      field: "amount",
      expectedValue: totalDebits,
      actualValue: statedAmount,
      suggestedResolution: "مراجعة المبالغ في بنود القيد",
      autoResolvable: false,
    });
  }

  // Check for very large amounts (anomaly)
  if (statedAmount > 1000000) {
    conflicts.push({
      id: randomUUID(),
      type: "amount_mismatch",
      severity: "medium",
      message: `المبلغ كبير جداً (${statedAmount.toLocaleString()} ريال) - يرجى التحقق`,
      field: "amount",
      suggestedResolution: "التأكد من صحة المبلغ",
      autoResolvable: false,
    });
  }

  // Check for very small amounts
  if (statedAmount > 0 && statedAmount < 0.01) {
    conflicts.push({
      id: randomUUID(),
      type: "amount_mismatch",
      severity: "medium",
      message: "المبلغ صغير جداً - قد يكون خطأ",
      field: "amount",
      suggestedResolution: "التحقق من المبلغ",
      autoResolvable: false,
    });
  }

  return conflicts;
}

// ═══════════════════════════════════════════════════════════
// Party Mismatch Detection
// ═══════════════════════════════════════════════════════════

function detectPartyMismatch(ctx: ConflictDetectionContext): Conflict[] {
  const conflicts: Conflict[] = [];
  const { operation, existingEntities } = ctx;

  if (!operation.party?.name || !existingEntities || existingEntities.length === 0) {
    return conflicts;
  }

  const partyName = operation.party.name;
  const partyType = operation.party.type;

  // Check if party exists with different type
  const matchingEntity = existingEntities.find((e) => {
    const nameMatch = e.name.toLowerCase().includes(partyName.toLowerCase()) ||
      partyName.toLowerCase().includes(e.name.toLowerCase()) ||
      (e.aliases || []).some((a) => a.toLowerCase().includes(partyName.toLowerCase()));
    return nameMatch;
  });

  if (matchingEntity && matchingEntity.entityType !== partyType) {
    conflicts.push({
      id: randomUUID(),
      type: "party_mismatch",
      severity: "medium",
      message: `الطرف "${partyName}" مسجل كـ "${matchingEntity.entityType}" ولكن تم تحديده كـ "${partyType}"`,
      field: "partyType",
      expectedValue: matchingEntity.entityType,
      actualValue: partyType,
      suggestedResolution: `استخدام النوع المسجل: ${matchingEntity.entityType}`,
      autoResolvable: true,
    });
  }

  // Check if party doesn't exist at all
  if (!matchingEntity) {
    conflicts.push({
      id: randomUUID(),
      type: "party_mismatch",
      severity: "low",
      message: `الطرف "${partyName}" غير مسجل في قاعدة البيانات`,
      field: "partyName",
      suggestedResolution: "إضافة الطرف ككيان جديد أو التحقق من الاسم",
      autoResolvable: false,
    });
  }

  return conflicts;
}

// ═══════════════════════════════════════════════════════════
// Date Anomaly Detection
// ═══════════════════════════════════════════════════════════

function detectDateAnomalies(ctx: ConflictDetectionContext): Conflict[] {
  const conflicts: Conflict[] = [];
  const { operation } = ctx;

  if (!operation.date?.value) return conflicts;

  const txDate = new Date(operation.date.value);
  const now = new Date();
  const diffMs = now.getTime() - txDate.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  // Future date
  if (txDate > now) {
    const futureDays = Math.floor((txDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    conflicts.push({
      id: randomUUID(),
      type: "date_anomaly",
      severity: futureDays > 30 ? "high" : "medium",
      message: `تاريخ المعاملة في المستقبل (${futureDays} يوم)`,
      field: "date",
      suggestedResolution: "التحقق من تاريخ المعاملة",
      autoResolvable: false,
    });
  }

  // Very old date (> 1 year)
  if (diffDays > 365) {
    conflicts.push({
      id: randomUUID(),
      type: "date_anomaly",
      severity: "medium",
      message: `تاريخ المعاملة قديم جداً (${diffDays} يوم مضت)`,
      field: "date",
      suggestedResolution: "التحقق من تاريخ المعاملة - قد يكون خطأ",
      autoResolvable: false,
    });
  }

  // Weekend (Friday/Saturday in Saudi Arabia)
  const dayOfWeek = txDate.getDay();
  if (dayOfWeek === 5 || dayOfWeek === 6) { // Friday = 5, Saturday = 6
    conflicts.push({
      id: randomUUID(),
      type: "date_anomaly",
      severity: "low",
      message: `تاريخ المعاملة يقع في عطلة نهاية الأسبوع (${dayOfWeek === 5 ? "الجمعة" : "السبت"})`,
      field: "date",
      suggestedResolution: "هذا طبيعي للعمليات الإلكترونية",
      autoResolvable: true,
    });
  }

  return conflicts;
}

// ═══════════════════════════════════════════════════════════
// Balance Imbalance Detection
// ═══════════════════════════════════════════════════════════

function detectBalanceImbalance(ctx: ConflictDetectionContext): Conflict[] {
  const conflicts: Conflict[] = [];
  const { entries } = ctx;

  const totalDebits = entries
    .filter((e) => e.entryType === "debit")
    .reduce((sum, e) => sum + e.amount, 0);
  const totalCredits = entries
    .filter((e) => e.entryType === "credit")
    .reduce((sum, e) => sum + e.amount, 0);

  const difference = Math.abs(totalDebits - totalCredits);

  if (difference > 0.01) {
    conflicts.push({
      id: randomUUID(),
      type: "balance_imbalance",
      severity: "critical",
      message: `القيد غير متوازن: المدين = ${totalDebits.toFixed(2)}، الدائن = ${totalCredits.toFixed(2)}، الفرق = ${difference.toFixed(2)}`,
      field: "entries",
      expectedValue: totalDebits,
      actualValue: totalCredits,
      suggestedResolution: "مراجعة بنود القيد وضبط المبالغ",
      autoResolvable: false,
    });
  }

  // Check for zero entries
  const zeroEntries = entries.filter((e) => e.amount === 0);
  if (zeroEntries.length > 0) {
    conflicts.push({
      id: randomUUID(),
      type: "balance_imbalance",
      severity: "warning",
      message: `${zeroEntries.length} بند/بنود ذات مبلغ صفر`,
      field: "entries",
      suggestedResolution: "إزالة البنود ذات المبلغ الصفر",
      autoResolvable: true,
    });
  }

  // Check for negative entries
  const negativeEntries = entries.filter((e) => e.amount < 0);
  if (negativeEntries.length > 0) {
    conflicts.push({
      id: randomUUID(),
      type: "balance_imbalance",
      severity: "error",
      message: `${negativeEntries.length} بند/بنود ذات مبلغ سالب`,
      field: "entries",
      suggestedResolution: "استخدام مبالغ موجبة فقط",
      autoResolvable: false,
    });
  }

  return conflicts;
}

// ═══════════════════════════════════════════════════════════
// Account Not Found Detection
// ═══════════════════════════════════════════════════════════

function detectAccountNotFound(ctx: ConflictDetectionContext): Conflict[] {
  const conflicts: Conflict[] = [];
  const { entries } = ctx;

  // Standard chart of accounts codes
  const validAccountCodes = new Set([
    // Assets
    "11001", "11002", "11003", "11004", "12001", "12002", "12003",
    "13001", "13002", "14001", "15001", "15002", "15003", "15004",
    "15005", "15006", "16001", "16002",
    // Liabilities
    "21001", "21002", "22001", "22002", "23001", "23002", "23003",
    "24001", "24002", "25001", "26001",
    // Equity
    "31001", "32001", "32002", "33001", "34001",
    // Revenue
    "41001", "41002", "41003", "41004", "42001", "43001", "43002",
    // COGS
    "51001", "51002", "51003", "51004",
    // Expenses
    "61001", "61002", "61003", "62001", "62002", "62003", "62004",
    "63001", "64001", "64002", "65001", "65002", "65003", "66001",
    "67001", "67002", "68001",
    // Tax
    "71001", "71002", "71003", "71004",
    // Subsidiary
    "91001", "92001", "92002", "93001",
  ]);

  for (const entry of entries) {
    if (!validAccountCodes.has(entry.accountCode)) {
      conflicts.push({
        id: randomUUID(),
        type: "account_not_found",
        severity: "high",
        message: `الحساب ${entry.accountCode} غير موجود في شجرة الحسابات المعتمدة`,
        field: `entry_${entry.accountCode}`,
        actualValue: entry.accountCode,
        suggestedResolution: "تحديث شجرة الحسابات أو استخدام حساب بديل",
        autoResolvable: false,
      });
    }
  }

  return conflicts;
}

// ═══════════════════════════════════════════════════════════
// Tax Inconsistency Detection
// ═══════════════════════════════════════════════════════════

function detectTaxInconsistency(ctx: ConflictDetectionContext): Conflict[] {
  const conflicts: Conflict[] = [];
  const { operation } = ctx;

  const taxInfo = operation.taxInfo as Record<string, unknown> | undefined;
  if (!taxInfo) return conflicts;

  const rate = taxInfo.rate as number | undefined;
  const amount = taxInfo.amount as number | undefined;
  const baseAmount = operation.amount?.value || 0;

  // Check rate validity
  if (rate !== undefined && (rate < 0 || rate > 1)) {
    conflicts.push({
      id: randomUUID(),
      type: "tax_inconsistency",
      severity: "error",
      message: `نسبة الضريبة ${rate} غير صالحة (يجب أن تكون بين 0 و 1)`,
      field: "taxRate",
      expectedValue: "0-1",
      actualValue: rate,
      suggestedResolution: "تصحيح نسبة الضريبة",
      autoResolvable: false,
    });
  }

  // Check tax amount consistency
  if (rate !== undefined && amount !== undefined && baseAmount > 0) {
    const expectedTax = baseAmount * rate;
    const diff = Math.abs(expectedTax - amount);
    if (diff > 0.01) {
      conflicts.push({
        id: randomUUID(),
        type: "tax_inconsistency",
        severity: "warning",
        message: `مبلغ الضريبة (${amount}) لا يتطابق مع النسبة (${(rate * 100).toFixed(0)}%) من المبلغ الأساسي (${expectedTax.toFixed(2)})`,
        field: "taxAmount",
        expectedValue: expectedTax.toFixed(2),
        actualValue: amount,
        suggestedResolution: "مراجعة حسابات الضريبة",
        autoResolvable: true,
      });
    }
  }

  return conflicts;
}

// ═══════════════════════════════════════════════════════════
// Currency Mismatch Detection
// ═══════════════════════════════════════════════════════════

function detectCurrencyMismatch(_ctx: ConflictDetectionContext): Conflict[] {
  // For now, we primarily support SAR
  // Future: detect when multiple currencies are involved
  return [];
}
