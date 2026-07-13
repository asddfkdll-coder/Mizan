// ============================================================
// Accounting Intelligence Engine
// Phase 2: Core Engine
// ============================================================

import { randomUUID } from "crypto";
import {
  ACCOUNT_MAPPING_RULES,
  TAX_RULES,
  VALIDATION_RULES,
} from "./rules/accounting-rules";
import {
  detectConflicts,
  type ConflictDetectionContext,
} from "./conflict-detector";
import {
  buildDecisionTrace,
  type DecisionContext,
} from "./decision-tracer";
import {
  validateTransaction,
  type ValidationContext,
} from "./validation-engine";
import { findAccount, findAccountByPattern } from "./chart-of-accounts";
import type {
  AccountingEngineInput,
  AccountingEngineOutput,
  AccountingTransaction,
  TransactionEntry,
  AccountingEntry,
  TransactionStatus,
  MissingDataRequest,
  Conflict,
  SuggestedAction,
  DecisionTrace,
  ValidationResult,
} from "./types";
import type { StructuredOperation, OperationType } from "../../types/accounting";

const ENGINE_VERSION = "2.0.0";

// ============================================================
// Accounting Engine
// ============================================================

export class AccountingEngine {
  private context: Record<string, unknown>;
  private decisionSteps: Array<{
    step: string;
    timestamp: string;
    input: Record<string, unknown>;
    output: Record<string, unknown>;
    reason: string;
    rule?: string;
    confidence: number;
  }> = [];

  constructor(context?: Record<string, unknown>) {
    this.context = context || {};
  }

  /**
   * Process a structured operation from Phase 1 and produce
   * a complete accounting transaction
   */
  async process(input: AccountingEngineInput): Promise<AccountingEngineOutput> {
    const startTime = Date.now();
    const traceId = randomUUID();
    this.decisionSteps = [];

    const { structuredOperation } = input;

    try {
      // Step 1: Classify & understand the operation
      const classification = this.classifyOperation(structuredOperation);
      this.logStep("classify_operation", { operation: structuredOperation }, classification, "تم تصنيف العملية المحاسبية", undefined, 0.9);

      // Step 2: Map to accounts (Chart of Accounts)
      const accountMapping = this.mapToAccounts(structuredOperation, classification);
      this.logStep("map_accounts", { classification }, accountMapping, "تم تحديد الحسابات المحاسبية", accountMapping.ruleName, accountMapping.confidence);

      // Step 3: Calculate amounts & tax
      const amountCalc = this.calculateAmounts(structuredOperation);
      this.logStep("calculate_amounts", { mapping: accountMapping }, amountCalc, "تم حساب المبالغ والضرائب", undefined, 0.95);

      // Step 4: Build transaction entries
      const entries = this.buildEntries(structuredOperation, accountMapping, amountCalc);
      this.logStep("build_entries", { amounts: amountCalc }, { entryCount: entries.length, balanced: this.isBalanced(entries) }, "تم بناء بنود القيد المحاسبي", undefined, 0.95);

      // Step 5: Validate
      const validationCtx: ValidationContext = {
        entries,
        operation: structuredOperation,
        accountMapping,
        amountCalc,
        existingTransactions: input.previousTransactions || [],
      };
      const validation = validateTransaction(validationCtx);
      this.logStep("validate", { entries: entries.map((e) => ({ code: e.accountCode, type: e.entryType, amount: e.amount })) }, { isValid: validation.isValid, issueCount: validation.issues.length }, `نتيجة التحقق: ${validation.isValid ? "صالح" : "غير صالح"} - ${validation.issues.length} ملاحظات`, undefined, validation.isValid ? 0.95 : 0.5);

      // Step 6: Detect conflicts
      const conflictCtx: ConflictDetectionContext = {
        operation: structuredOperation,
        entries,
        existingTransactions: input.previousTransactions || [],
        existingEntities: input.existingEntities || [],
      };
      const conflicts = detectConflicts(conflictCtx);
      this.logStep("detect_conflicts", { entries }, { conflictCount: conflicts.length }, `تم اكتشاف ${conflicts.length} تعارضات`, undefined, conflicts.length === 0 ? 1.0 : 0.7);

      // Step 7: Build transaction object
      const transaction = this.buildTransaction(
        structuredOperation,
        entries,
        validation,
        input,
        traceId,
        classification
      );
      this.logStep("build_transaction", { entries, validation }, { id: transaction.id, status: transaction.status, entryCount: transaction.entries.length }, "تم بناء كائن المعاملة المحاسبية", undefined, 0.95);

      // Step 8: Build decision trace
      const decisionTrace = this.buildDecisionTrace(traceId, structuredOperation, transaction);
      transaction.decisionTrace = decisionTrace;
      this.logStep("build_decision_trace", { transactionId: transaction.id }, { traceId, stepCount: decisionTrace.steps.length }, "تم بناء سجل القرارات", undefined, 1.0);

      // Step 9: Check for missing data
      const missingData = this.detectMissingData(structuredOperation, entries, validation);
      this.logStep("detect_missing_data", { validation }, { missingCount: missingData.length }, `تم اكتشاف ${missingData.length} حقول ناقصة`, undefined, missingData.length === 0 ? 1.0 : 0.6);

      // Step 10: Suggest actions
      const suggestedActions = this.suggestActions(transaction, conflicts, missingData);
      this.logStep("suggest_actions", { conflicts, missingData }, { actionCount: suggestedActions.length }, `تم اقتراح ${suggestedActions.length} إجراءات`, undefined, 0.85);

      // Determine final status
      const finalStatus = this.determineStatus(validation, conflicts, missingData);
      transaction.status = finalStatus;

      const processingTimeMs = Date.now() - startTime;

      return {
        transaction,
        missingDataRequests: missingData,
        conflicts,
        suggestedActions,
        processingTimeMs,
      };
    } catch (error) {
      // Log error in decision trace
      this.logStep("error", {}, { error: (error as Error).message }, `حدث خطأ في المعالجة: ${(error as Error).message}`, undefined, 0);

      const errorTransaction = this.buildErrorTransaction(structuredOperation, input, traceId, (error as Error).message);
      const processingTimeMs = Date.now() - startTime;

      return {
        transaction: errorTransaction,
        missingDataRequests: this.getCriticalMissingData(structuredOperation),
        conflicts: [{
          id: randomUUID(),
          type: "system_error",
          severity: "critical",
          message: `حدث خطأ في محرك المحاسبة: ${(error as Error).message}`,
          field: "system",
          autoResolvable: false,
        } as unknown as Conflict],
        suggestedActions: [{
          action: "retry",
          description: "إعادة المحاولة بعد التحقق من البيانات",
          confidence: 0.5,
          autoApplicable: false,
        }],
        processingTimeMs,
      };
    }
  }

  // ============================================================
  // Private: Classification
  // ============================================================

  private classifyOperation(op: StructuredOperation): {
    classification: string;
    complexity: "simple" | "compound";
    confidence: number;
  } {
    const type = op.type;
    const hasMultipleItems = (op.items?.length ?? 0) > 1;
    const hasTax = op.taxInfo !== undefined;
    const hasMultipleParties = op.party !== undefined && (op as Record<string, unknown>).secondaryParty !== undefined;

    let complexity: "simple" | "compound" = "simple";
    if (hasMultipleItems || hasTax || hasMultipleParties || ["transfer", "bank_reconcile", "salary"].includes(type)) {
      complexity = "compound";
    }

    return {
      classification: `${type}_${complexity}`,
      complexity,
      confidence: op.confidence || 0.8,
    };
  }

  // ============================================================
  // Private: Account Mapping
  // ============================================================

  private mapToAccounts(
    op: StructuredOperation,
    classification: { classification: string; complexity: string; confidence: number }
  ): {
    debitAccount: string;
    debitAccountName: string;
    creditAccount: string;
    creditAccountName: string;
    additionalAccounts: Array<{ code: string; name: string; type: string; amount?: number }>;
    taxAccount?: { code: string; name: string; rate: number };
    ruleName: string;
    confidence: number;
  } {
    const type = op.type;
    const paymentMethod = op.paymentMethod || "unknown";
    const partyType = op.party?.type || "other";
    const description = op.description || "";

    // Find matching rule
    let matchedRule = ACCOUNT_MAPPING_RULES.find((rule) => {
      if (rule.operationType !== type) return false;
      if (rule.partyType && rule.partyType !== partyType) return false;
      if (rule.paymentMethod && rule.paymentMethod !== paymentMethod) return false;
      if (rule.descriptionPattern && !rule.descriptionPattern.test(description)) return false;
      if (rule.conditions) {
        return rule.conditions.every((cond) => this.checkCondition(op, cond));
      }
      return true;
    });

    // Fallback: find by operation type only
    if (!matchedRule) {
      matchedRule = ACCOUNT_MAPPING_RULES.find((rule) => rule.operationType === type && rule.priority >= 100);
    }

    // Default fallback
    if (!matchedRule) {
      const debitAcct = findAccountByPattern(description) || { code: "68001", nameAr: "مصروفات عامة" };
      const creditAcct = paymentMethod === "cash"
        ? { code: "11001", nameAr: "النقدية بالصندوق" }
        : { code: "11002", nameAr: "النقدية بالبنك" };

      return {
        debitAccount: debitAcct.code,
        debitAccountName: debitAcct.nameAr,
        creditAccount: creditAcct.code,
        creditAccountName: creditAcct.nameAr,
        additionalAccounts: [],
        ruleName: "default_fallback",
        confidence: 0.5,
      };
    }

    // Check for tax
    let taxAccount;
    const taxRule = TAX_RULES.find((t) => t.appliesTo.includes(type));
    if (taxRule) {
      taxAccount = {
        code: type === "purchase" || type === "expense" ? "23002" : "23001",
        nameAr: type === "purchase" || type === "expense" ? "ضريبة القيمة المضافة المستردة" : "ضريبة القيمة المضافة المستحقة",
        rate: taxRule.rate,
      };
    }

    return {
      debitAccount: matchedRule.debitAccount,
      debitAccountName: matchedRule.debitAccountName,
      creditAccount: matchedRule.creditAccount,
      creditAccountName: matchedRule.creditAccountName,
      additionalAccounts: matchedRule.additionalAccounts || [],
      taxAccount,
      ruleName: `rule_${matchedRule.operationType}_${matchedRule.priority}`,
      confidence: matchedRule.confidence,
    };
  }

  // ============================================================
  // Private: Amount Calculation
  // ============================================================

  private calculateAmounts(op: StructuredOperation): {
    baseAmount: number;
    taxAmount: number;
    totalAmount: number;
    taxRate: number;
    currency: string;
  } {
    const baseAmount = op.amount?.value || 0;
    const currency = op.amount?.currency || "SAR";

    // Check for explicit tax info
    let taxRate = 0;
    if (op.taxInfo && typeof op.taxInfo === "object") {
      const taxInfo = op.taxInfo as Record<string, unknown>;
      taxRate = (taxInfo.rate as number) || 0;
    } else {
      // Default VAT rate for Saudi Arabia (15%)
      const taxRule = TAX_RULES.find((t) => t.appliesTo.includes(op.type));
      if (taxRule) {
        taxRate = taxRule.rate;
      }
    }

    // Check if amount includes tax or not
    let taxAmount = 0;
    const taxInfo = op.taxInfo as Record<string, unknown> | undefined;
    if (taxInfo?.included === true) {
      // Amount includes tax: tax = amount - (amount / (1 + rate))
      taxAmount = baseAmount - baseAmount / (1 + taxRate);
    } else {
      // Amount excludes tax
      taxAmount = baseAmount * taxRate;
    }

    const totalAmount = baseAmount + (taxInfo?.included === true ? 0 : taxAmount);

    return {
      baseAmount,
      taxAmount: Math.round(taxAmount * 100) / 100,
      totalAmount: Math.round(totalAmount * 100) / 100,
      taxRate,
      currency,
    };
  }

  // ============================================================
  // Private: Build Entries
  // ============================================================

  private buildEntries(
    op: StructuredOperation,
    mapping: { debitAccount: string; debitAccountName: string; creditAccount: string; creditAccountName: string; additionalAccounts: Array<{ code: string; name: string; type: string; amount?: number }>; taxAccount?: { code: string; name: string; rate: number } },
    amounts: { baseAmount: number; taxAmount: number; totalAmount: number }
  ): TransactionEntry[] {
    const entries: TransactionEntry[] = [];
    let lineNumber = 1;

    // Main debit entry
    entries.push({
      id: randomUUID(),
      accountCode: mapping.debitAccount,
      accountName: mapping.debitAccountName,
      entryType: "debit",
      amount: amounts.baseAmount,
      currency: op.amount?.currency || "SAR",
      description: op.description || `${mapping.debitAccountName} - ${op.party?.name || ""}`,
      reference: op.reference || undefined,
      lineNumber: lineNumber++,
    });

    // Tax entry if applicable
    if (amounts.taxAmount > 0 && mapping.taxAccount) {
      entries.push({
        id: randomUUID(),
        accountCode: mapping.taxAccount.code,
        accountName: mapping.taxAccount.nameAr,
        entryType: "debit",
        amount: amounts.taxAmount,
        currency: op.amount?.currency || "SAR",
        description: `ضريبة القيمة المضافة ${(mapping.taxAccount.rate * 100).toFixed(0)}%`,
        lineNumber: lineNumber++,
      });
    }

    // Additional accounts
    for (const acct of mapping.additionalAccounts) {
      entries.push({
        id: randomUUID(),
        accountCode: acct.code,
        accountName: acct.name,
        entryType: acct.type as "debit" | "credit",
        amount: acct.amount || amounts.baseAmount,
        currency: op.amount?.currency || "SAR",
        description: op.description || acct.name,
        lineNumber: lineNumber++,
      });
    }

    // Main credit entry
    const creditAmount = amounts.totalAmount;
    entries.push({
      id: randomUUID(),
      accountCode: mapping.creditAccount,
      accountName: mapping.creditAccountName,
      entryType: "credit",
      amount: creditAmount,
      currency: op.amount?.currency || "SAR",
      description: op.description || `${mapping.creditAccountName} - ${op.party?.name || ""}`,
      reference: op.reference || undefined,
      lineNumber: lineNumber++,
    });

    return entries;
  }

  // ============================================================
  // Private: Build Transaction
  // ============================================================

  private buildTransaction(
    op: StructuredOperation,
    entries: TransactionEntry[],
    validation: ValidationResult,
    input: AccountingEngineInput,
    traceId: string,
    classification: { classification: string; complexity: string }
  ): AccountingTransaction {
    const now = new Date();
    const totalDebit = entries.filter((e) => e.entryType === "debit").reduce((sum, e) => sum + e.amount, 0);
    const totalCredit = entries.filter((e) => e.entryType === "credit").reduce((sum, e) => sum + e.amount, 0);

    const txDate = op.date?.value ? new Date(op.date.value) : new Date();
    const accountingPeriod = `${txDate.getFullYear()}-${String(txDate.getMonth() + 1).padStart(2, "0")}`;

    return {
      id: randomUUID(),
      operationType: op.type,
      status: "draft",

      transactionDate: txDate.toISOString().split("T")[0],
      accountingPeriod,
      fiscalYear: txDate.getFullYear().toString(),
      reference: op.reference || `TXN-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${Math.floor(Math.random() * 10000).toString().padStart(4, "0")}`,
      description: op.description || `${op.type} - ${op.party?.name || "غير محدد"}`,

      entries,
      totalDebit: Math.round(totalDebit * 100) / 100,
      totalCredit: Math.round(totalCredit * 100) / 100,
      isBalanced: Math.abs(totalDebit - totalCredit) < 0.01,
      currency: op.amount?.currency || "SAR",

      partyType: op.party?.type,
      partyName: op.party?.name,

      taxAmount: (op.taxInfo as Record<string, unknown> | undefined)?.amount as number | undefined,
      taxRate: (op.taxInfo as Record<string, unknown> | undefined)?.rate as number | undefined,

      category: op.category,
      subcategory: op.subcategory,
      tags: op.tags || [],

      validationResult: validation,
      decisionTrace: {
        traceId,
        startedAt: now.toISOString(),
        completedAt: now.toISOString(),
        steps: [],
        finalDecision: "processing",
        overallConfidence: 0,
        engineVersion: ENGINE_VERSION,
      },

      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      createdBy: input.userId,

      sourceConversationId: input.conversationId,
      sourceMessageId: input.messageId,
      rawExtraction: op.rawExtraction,
    };
  }

  // ============================================================
  // Private: Missing Data Detection
  // ============================================================

  private detectMissingData(
    op: StructuredOperation,
    _entries: TransactionEntry[],
    validation: ValidationResult
  ): MissingDataRequest[] {
    const missing: MissingDataRequest[] = [];

    // Check critical fields
    if (!op.amount || op.amount.value <= 0) {
      missing.push({
        field: "amount",
        question: "ما هو المبلغ الدقيق للعملية؟",
        priority: "required",
        example: "5000 ريال",
        whyNeeded: "المبلغ إلزامي لإنشاء القيد المحاسبي",
      });
    }

    if (!op.party || !op.party.name) {
      missing.push({
        field: "party",
        question: "من هو الطرف المتعامل معه في هذه العملية؟",
        priority: "required",
        example: "شركة عبداللطيف جميل",
        whyNeeded: "اسم الطريق مطلوب لتسجيل العملية بشكل صحيح",
      });
    }

    if (!op.date) {
      missing.push({
        field: "date",
        question: "ما هو تاريخ العملية؟",
        priority: "recommended",
        example: "اليوم / 15 يناير 2024",
        whyNeeded: "التاريخ مطلوب للفترة المحاسبية",
      });
    }

    // Add validation-related missing data
    for (const issue of validation.issues) {
      if (issue.severity === "error" && issue.suggestedFix) {
        const existing = missing.find((m) => m.field === issue.field);
        if (!existing) {
          missing.push({
            field: issue.field,
            question: issue.message,
            priority: "required",
            whyNeeded: issue.details?.reason as string || "مطلوب لإصلاح خطأ التحقق",
          });
        }
      }
    }

    return missing;
  }

  // ============================================================
  // Private: Action Suggestions
  // ============================================================

  private suggestActions(
    tx: AccountingTransaction,
    conflicts: Conflict[],
    missingData: MissingDataRequest[]
  ): SuggestedAction[] {
    const actions: SuggestedAction[] = [];

    if (missingData.length > 0) {
      actions.push({
        action: "request_clarification",
        description: `اطلب استكمال ${missingData.length} حقول ناقصة قبل المتابعة`,
        confidence: 0.9,
        autoApplicable: false,
      });
    }

    if (conflicts.length > 0) {
      const autoResolvable = conflicts.filter((c) => c.autoResolvable);
      if (autoResolvable.length > 0) {
        actions.push({
          action: "resolve_conflicts_auto",
          description: `حل ${autoResolvable.length} تعارضات تلقائياً`,
          confidence: 0.8,
          autoApplicable: true,
        });
      }
      const manual = conflicts.filter((c) => !c.autoResolvable);
      if (manual.length > 0) {
        actions.push({
          action: "review_conflicts",
          description: `راجع ${manual.length} تعارضات يدوياً`,
          confidence: 0.7,
          autoApplicable: false,
        });
      }
    }

    if (tx.isBalanced && missingData.length === 0 && conflicts.length === 0) {
      actions.push({
        action: "approve_transaction",
        description: "القيد متوازن وكامل - يمكن الموافقة عليه",
        confidence: 0.95,
        autoApplicable: true,
      });
    }

    if (!tx.isBalanced) {
      actions.push({
        action: "fix_imbalance",
        description: `القيد غير متوازن (مدين: ${tx.totalDebit} / دائن: ${tx.totalCredit})`,
        confidence: 0.9,
        autoApplicable: false,
      });
    }

    actions.push({
      action: "save_draft",
      description: "حفظ كمسودة للمراجعة لاحقاً",
      confidence: 1.0,
      autoApplicable: true,
    });

    return actions;
  }

  // ============================================================
  // Private: Determine Status
  // ============================================================

  private determineStatus(
    validation: ValidationResult,
    conflicts: Conflict[],
    missingData: MissingDataRequest[]
  ): TransactionStatus {
    const hasErrors = validation.errors.length > 0;
    const hasCriticalConflicts = conflicts.some((c) => c.severity === "critical" || c.severity === "high");
    const hasRequiredMissing = missingData.some((m) => m.priority === "required");

    if (hasCriticalConflicts) return "has_warnings";
    if (hasRequiredMissing) return "pending_info";
    if (hasErrors) return "has_warnings";
    if (conflicts.some((c) => c.severity === "medium")) return "has_warnings";
    if (missingData.some((m) => m.priority === "recommended")) return "ready";
    return "ready";
  }

  // ============================================================
  // Private: Error Handling
  // ============================================================

  private buildErrorTransaction(
    op: StructuredOperation,
    input: AccountingEngineInput,
    traceId: string,
    errorMessage: string
  ): AccountingTransaction {
    const now = new Date();
    return {
      id: randomUUID(),
      operationType: op.type,
      status: "draft",
      transactionDate: now.toISOString().split("T")[0],
      accountingPeriod: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`,
      fiscalYear: now.getFullYear().toString(),
      reference: `ERROR-${Date.now()}`,
      description: `خطأ في المعالجة: ${errorMessage}`,
      entries: [],
      totalDebit: 0,
      totalCredit: 0,
      isBalanced: false,
      currency: "SAR",
      tags: ["error"],
      validationResult: {
        isValid: false,
        canProceed: false,
        issues: [{
          code: "ENGINE_ERROR",
          field: "system",
          message: errorMessage,
          severity: "error",
        }],
        errors: [{
          code: "ENGINE_ERROR",
          field: "system",
          message: errorMessage,
          severity: "error",
        }],
        warnings: [],
        infos: [],
        checkedAt: now.toISOString(),
        checkedBy: `mizan-accounting-engine@${ENGINE_VERSION}`,
      },
      decisionTrace: {
        traceId,
        startedAt: now.toISOString(),
        completedAt: now.toISOString(),
        steps: this.decisionSteps,
        finalDecision: "error",
        overallConfidence: 0,
        engineVersion: ENGINE_VERSION,
      },
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      createdBy: input.userId,
      sourceConversationId: input.conversationId,
      sourceMessageId: input.messageId,
    };
  }

  private getCriticalMissingData(op: StructuredOperation): MissingDataRequest[] {
    const missing: MissingDataRequest[] = [];
    if (!op.amount || op.amount.value <= 0) {
      missing.push({
        field: "amount",
        question: "ما هو المبلغ؟",
        priority: "required",
        whyNeeded: "المبلغ إلزامي",
      });
    }
    return missing;
  }

  // ============================================================
  // Private: Helpers
  // ============================================================

  private checkCondition(
    op: StructuredOperation,
    condition: { field: string; operator: string; value: unknown }
  ): boolean {
    const value = this.getFieldValue(op, condition.field);
    switch (condition.operator) {
      case "equals":
        return value === condition.value;
      case "contains":
        return typeof value === "string" && value.includes(condition.value as string);
      case "matches":
        return typeof value === "string" && new RegExp(condition.value as string).test(value);
      case "exists":
        return value !== undefined && value !== null;
      default:
        return false;
    }
  }

  private getFieldValue(op: StructuredOperation, field: string): unknown {
    const record = op as Record<string, unknown>;
    return record[field];
  }

  private isBalanced(entries: TransactionEntry[]): boolean {
    const debits = entries.filter((e) => e.entryType === "debit").reduce((s, e) => s + e.amount, 0);
    const credits = entries.filter((e) => e.entryType === "credit").reduce((s, e) => s + e.amount, 0);
    return Math.abs(debits - credits) < 0.01;
  }

  private logStep(
    step: string,
    input: Record<string, unknown>,
    output: Record<string, unknown>,
    reason: string,
    rule?: string,
    confidence: number = 0.8
  ): void {
    this.decisionSteps.push({
      step,
      timestamp: new Date().toISOString(),
      input,
      output,
      reason,
      rule,
      confidence,
    });
  }

  private buildDecisionTrace(
    traceId: string,
    _op: StructuredOperation,
    tx: AccountingTransaction
  ): DecisionTrace {
    const avgConfidence = this.decisionSteps.length > 0
      ? this.decisionSteps.reduce((s, d) => s + d.confidence, 0) / this.decisionSteps.length
      : 0;

    return {
      traceId,
      startedAt: this.decisionSteps[0]?.timestamp || new Date().toISOString(),
      completedAt: new Date().toISOString(),
      steps: this.decisionSteps.map((d) => ({
        step: d.step,
        timestamp: d.timestamp,
        input: d.input,
        output: d.output,
        reason: d.reason,
        rule: d.rule,
        confidence: d.confidence,
      })),
      finalDecision: tx.status === "ready" ? "approve" : tx.status === "pending_info" ? "request_clarification" : "review",
      overallConfidence: Math.round(avgConfidence * 100) / 100,
      engineVersion: ENGINE_VERSION,
    };
  }
}

// ============================================================
// Singleton
// ============================================================

let engineInstance: AccountingEngine | null = null;

export function getAccountingEngine(context?: Record<string, unknown>): AccountingEngine {
  if (!engineInstance) {
    engineInstance = new AccountingEngine(context);
  }
  return engineInstance;
}

export function resetAccountingEngine(): void {
  engineInstance = null;
}
