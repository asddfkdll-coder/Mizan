// ============================================================
// Decision Tracer
// Phase 2: Records every decision made by the accounting engine
// ============================================================

import { randomUUID } from "crypto";
import type { DecisionTrace, DecisionStep } from "./types";
import type { StructuredOperation } from "../../types/accounting";

const ENGINE_VERSION = "2.0.0";

export interface DecisionContext {
  operation: StructuredOperation;
  classification: string;
  accountMapping: {
    debitAccount: string;
    debitAccountName: string;
    creditAccount: string;
    creditAccountName: string;
    ruleName: string;
    confidence: number;
  };
  amountCalculation: {
    baseAmount: number;
    taxAmount: number;
    totalAmount: number;
    taxRate: number;
  };
  validation: {
    isValid: boolean;
    issueCount: number;
  };
  conflicts: {
    count: number;
    critical: number;
  };
}

/**
 * Build a complete decision trace for an accounting transaction
 */
export function buildDecisionTrace(
  traceId: string,
  operation: StructuredOperation,
  context: DecisionContext
): DecisionTrace {
  const steps: DecisionStep[] = [];
  const now = new Date();

  // Step 1: Intent Classification
  steps.push({
    step: "intent_classification",
    timestamp: now.toISOString(),
    input: {
      text: operation.description || "",
      originalType: operation.type,
    },
    output: {
      classification: context.classification,
    },
    reason: `تم تصنيف العملية كنوع: ${operation.type} (${context.classification})`,
    confidence: operation.confidence || 0.8,
  });

  // Step 2: Account Mapping
  steps.push({
    step: "account_mapping",
    timestamp: now.toISOString(),
    input: {
      operationType: operation.type,
      partyType: operation.party?.type,
      paymentMethod: operation.paymentMethod,
      description: operation.description,
    },
    output: {
      debitAccount: context.accountMapping.debitAccount,
      debitAccountName: context.accountMapping.debitAccountName,
      creditAccount: context.accountMapping.creditAccount,
      creditAccountName: context.accountMapping.creditAccountName,
      rule: context.accountMapping.ruleName,
    },
    reason: `تم ربط العملية بالحسابات: مدين ${context.accountMapping.debitAccountName} (${context.accountMapping.debitAccount})، دائن ${context.accountMapping.creditAccountName} (${context.accountMapping.creditAccount})`,
    rule: context.accountMapping.ruleName,
    confidence: context.accountMapping.confidence,
  });

  // Step 3: Amount Calculation
  steps.push({
    step: "amount_calculation",
    timestamp: now.toISOString(),
    input: {
      baseAmount: context.amountCalculation.baseAmount,
      taxRate: context.amountCalculation.taxRate,
    },
    output: {
      baseAmount: context.amountCalculation.baseAmount,
      taxAmount: context.amountCalculation.taxAmount,
      totalAmount: context.amountCalculation.totalAmount,
    },
    reason: `تم حساب المبالغ: أساسي ${context.amountCalculation.baseAmount}، ضريبة ${context.amountCalculation.taxAmount}، إجمالي ${context.amountCalculation.totalAmount}`,
    confidence: 0.95,
  });

  // Step 4: Tax Application
  if (context.amountCalculation.taxRate > 0) {
    steps.push({
      step: "tax_application",
      timestamp: now.toISOString(),
      input: {
        taxRate: context.amountCalculation.taxRate,
        baseAmount: context.amountCalculation.baseAmount,
      },
      output: {
        taxAmount: context.amountCalculation.taxAmount,
        totalAmount: context.amountCalculation.totalAmount,
      },
      reason: `تم تطبيق ضريبة القيمة المضافة بنسبة ${(context.amountCalculation.taxRate * 100).toFixed(0)}% = ${context.amountCalculation.taxAmount}`,
      confidence: 0.95,
    });
  }

  // Step 5: Validation
  steps.push({
    step: "validation",
    timestamp: now.toISOString(),
    input: {
      entryCount: 2, // simplified
    },
    output: {
      isValid: context.validation.isValid,
      issueCount: context.validation.issueCount,
    },
    reason: context.validation.isValid
      ? "التحقق ناجح - لا يوجد أخطاء"
      : `التحقق فشل - ${context.validation.issueCount} مشاكل`,
    confidence: context.validation.isValid ? 0.95 : 0.5,
  });

  // Step 6: Conflict Detection
  steps.push({
    step: "conflict_detection",
    timestamp: now.toISOString(),
    input: {
      operationType: operation.type,
    },
    output: {
      conflictCount: context.conflicts.count,
      criticalCount: context.conflicts.critical,
    },
    reason: context.conflicts.count === 0
      ? "لم يتم اكتشاف تعارضات"
      : `تم اكتشاف ${context.conflicts.count} تعارضات (${context.conflicts.critical} حرجة)`,
    confidence: context.conflicts.count === 0 ? 1.0 : 0.7,
  });

  // Step 7: Final Decision
  const hasErrors = !context.validation.isValid;
  const hasCriticalConflicts = context.conflicts.critical > 0;
  let finalDecision = "approve";
  let overallConfidence = 0.9;

  if (hasCriticalConflicts) {
    finalDecision = "reject";
    overallConfidence = 0.3;
  } else if (hasErrors) {
    finalDecision = "request_clarification";
    overallConfidence = 0.5;
  } else if (context.conflicts.count > 0) {
    finalDecision = "review";
    overallConfidence = 0.7;
  }

  steps.push({
    step: "final_decision",
    timestamp: now.toISOString(),
    input: {
      validation: context.validation,
      conflicts: context.conflicts,
    },
    output: {
      decision: finalDecision,
      confidence: overallConfidence,
    },
    reason: `القرار النهائي: ${translateDecision(finalDecision)} (ثقة: ${(overallConfidence * 100).toFixed(0)}%)`,
    confidence: overallConfidence,
  });

  return {
    traceId,
    startedAt: steps[0]?.timestamp || now.toISOString(),
    completedAt: now.toISOString(),
    steps,
    finalDecision,
    overallConfidence: Math.round(overallConfidence * 100) / 100,
    engineVersion: ENGINE_VERSION,
  };
}

/**
 * Add a custom decision step
 */
export function addDecisionStep(
  trace: DecisionTrace,
  step: Omit<DecisionStep, "timestamp">
): DecisionTrace {
  return {
    ...trace,
    steps: [
      ...trace.steps,
      {
        ...step,
        timestamp: new Date().toISOString(),
      },
    ],
  };
}

/**
 * Get human-readable decision trace in Arabic
 */
export function getDecisionTraceArabic(trace: DecisionTrace): string {
  const lines: string[] = [];
  lines.push(`سجل القرارات #${trace.traceId}`);
  lines.push(`الإصدار: ${trace.engineVersion}`);
  lines.push(`الوقت: ${trace.startedAt}`);
  lines.push(`القرار النهائي: ${translateDecision(trace.finalDecision)}`);
  lines.push(`مستوى الثقة: ${(trace.overallConfidence * 100).toFixed(0)}%`);
  lines.push("");
  lines.push("الخطوات:");

  for (let i = 0; i < trace.steps.length; i++) {
    const step = trace.steps[i];
    lines.push(`\n${i + 1}. ${translateStepName(step.step)}`);
    lines.push(`   السبب: ${step.reason}`);
    if (step.rule) {
      lines.push(`   القاعدة: ${step.rule}`);
    }
    lines.push(`   الثقة: ${(step.confidence * 100).toFixed(0)}%`);
  }

  return lines.join("\n");
}

/**
 * Translate decision names to Arabic
 */
function translateDecision(decision: string): string {
  const translations: Record<string, string> = {
    approve: "موافقة",
    reject: "رفض",
    review: "مراجعة",
    request_clarification: "طلب توضيح",
    processing: "جاري المعالجة",
    error: "خطأ",
  };
  return translations[decision] || decision;
}

/**
 * Translate step names to Arabic
 */
function translateStepName(step: string): string {
  const translations: Record<string, string> = {
    intent_classification: "تصنيف النية",
    account_mapping: "ربط الحسابات",
    amount_calculation: "حساب المبالغ",
    tax_application: "تطبيق الضريبة",
    validation: "التحقق",
    conflict_detection: "اكتشاف التعارضات",
    missing_data_detection: "اكتشاف البيانات الناقصة",
    final_decision: "القرار النهائي",
    build_entries: "بناء البنود",
    build_transaction: "بناء المعاملة",
    error: "خطأ",
  };
  return translations[step] || step;
}

/**
 * Export decision trace as JSON for API
 */
export function exportDecisionTrace(trace: DecisionTrace): Record<string, unknown> {
  return {
    traceId: trace.traceId,
    engineVersion: trace.engineVersion,
    startedAt: trace.startedAt,
    completedAt: trace.completedAt,
    finalDecision: trace.finalDecision,
    finalDecisionAr: translateDecision(trace.finalDecision),
    overallConfidence: trace.overallConfidence,
    stepCount: trace.steps.length,
    steps: trace.steps.map((s) => ({
      step: s.step,
      stepNameAr: translateStepName(s.step),
      timestamp: s.timestamp,
      reason: s.reason,
      rule: s.rule,
      confidence: s.confidence,
    })),
  };
}
