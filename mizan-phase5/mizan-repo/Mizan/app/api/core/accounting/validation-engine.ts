// ============================================================
// Validation Engine
// Phase 2: Validates accounting transactions
// ============================================================

import { VALIDATION_RULES } from "./rules/accounting-rules";
import type { ValidationResult, ValidationIssue, ValidationContext } from "./types";

const ENGINE_VERSION = "2.0.0";

/**
 * Validate a transaction against all accounting rules
 */
export function validateTransaction(context: ValidationContext): ValidationResult {
  const issues: ValidationIssue[] = [];
  const { operation, entries } = context;

  // Apply each validation rule
  for (const rule of VALIDATION_RULES) {
    // Check if rule applies to this operation type
    if (!rule.appliesTo.includes(operation.type)) {
      continue;
    }

    try {
      const isValid = rule.validate({ operation, entries });
      if (!isValid) {
        issues.push({
          code: rule.code,
          field: rule.severity === "error" ? rule.name : rule.name,
          message: rule.message,
          severity: rule.severity,
          suggestedFix: rule.suggestedFix,
        });
      }
    } catch (error) {
      // If validation throws, treat as error
      issues.push({
        code: `${rule.code}_ERROR`,
        field: rule.name,
        message: `خطأ في التحقق: ${(error as Error).message}`,
        severity: "error",
        details: { originalRule: rule.code },
      });
    }
  }

  // Separate by severity
  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");
  const infos = issues.filter((i) => i.severity === "info");

  // Determine if valid and can proceed
  const isValid = errors.length === 0;
  const canProceed = errors.length === 0 && warnings.length <= 3; // Allow up to 3 warnings

  return {
    isValid,
    canProceed,
    issues,
    errors,
    warnings,
    infos,
    checkedAt: new Date().toISOString(),
    checkedBy: `mizan-accounting-engine@${ENGINE_VERSION}`,
  };
}

/**
 * Validate a single aspect of a transaction
 */
export function validateSingle(
  ruleCode: string,
  context: ValidationContext
): ValidationIssue | null {
  const rule = VALIDATION_RULES.find((r) => r.code === ruleCode);
  if (!rule) return null;

  const isValid = rule.validate({ operation: context.operation, entries: context.entries });
  if (isValid) return null;

  return {
    code: rule.code,
    field: rule.name,
    message: rule.message,
    severity: rule.severity,
    suggestedFix: rule.suggestedFix,
  };
}

/**
 * Check if a transaction is ready for approval
 */
export function isReadyForApproval(context: ValidationContext): {
  ready: boolean;
  reasons: string[];
} {
  const result = validateTransaction(context);
  const reasons: string[] = [];

  if (!result.isValid) {
    reasons.push(...result.errors.map((e) => e.message));
  }

  if (result.warnings.length > 0) {
    reasons.push(...result.warnings.map((w) => `تحذير: ${w.message}`));
  }

  // Check balance
  const totalDebits = context.entries
    .filter((e) => e.entryType === "debit")
    .reduce((sum, e) => sum + e.amount, 0);
  const totalCredits = context.entries
    .filter((e) => e.entryType === "credit")
    .reduce((sum, e) => sum + e.amount, 0);

  if (Math.abs(totalDebits - totalCredits) > 0.01) {
    reasons.push(`القيد غير متوازن: المدين ${totalDebits} ≠ الدائن ${totalCredits}`);
  }

  // Check minimum entries
  if (context.entries.length < 2) {
    reasons.push("القيد يجب أن يحتوي على بندين على الأقل");
  }

  return {
    ready: reasons.length === 0,
    reasons,
  };
}

/**
 * Get validation summary as Arabic text
 */
export function getValidationSummaryArabic(result: ValidationResult): string {
  const parts: string[] = [];

  if (result.isValid && result.warnings.length === 0) {
    parts.push("✅ القيد صالح وكامل");
  } else if (result.isValid) {
    parts.push(`⚠️ القيد صالح مع ${result.warnings.length} تحذيرات`);
  } else {
    parts.push(`❌ القيد غير صالح: ${result.errors.length} أخطاء`);
  }

  if (result.errors.length > 0) {
    parts.push("\nالأخطاء:");
    for (const e of result.errors) {
      parts.push(`  • ${e.message}`);
      if (e.suggestedFix) {
        parts.push(`    💡 ${e.suggestedFix}`);
      }
    }
  }

  if (result.warnings.length > 0) {
    parts.push("\nالتحذيرات:");
    for (const w of result.warnings) {
      parts.push(`  • ${w.message}`);
    }
  }

  if (result.infos.length > 0) {
    parts.push("\nملاحظات:");
    for (const i of result.infos) {
      parts.push(`  • ${i.message}`);
    }
  }

  return parts.join("\n");
}
