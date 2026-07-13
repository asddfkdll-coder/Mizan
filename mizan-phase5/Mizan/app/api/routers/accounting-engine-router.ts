// ============================================================
// Accounting Engine Router
// Phase 2: tRPC router for the Accounting Intelligence Engine
// ============================================================

import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { getAccountingEngine } from "../core/accounting/accounting-engine";
import { validateTransaction, isReadyForApproval } from "../core/accounting/validation-engine";
import { detectConflicts } from "../core/accounting/conflict-detector";
import { getDecisionTraceArabic, exportDecisionTrace } from "../core/accounting/decision-tracer";
import { findAccount, searchAccounts, getFullChartOfAccounts } from "../core/accounting/chart-of-accounts";
import { getMissingFieldRules } from "../core/accounting/rules/accounting-rules";
import { getDb } from "../queries/connection";
import { accountingOperations, operationItems, auditLogs } from "../../db/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import type { AccountingEngineInput } from "../core/accounting/types";

export const accountingEngineRouter = createRouter({
  // Process a structured operation through the accounting engine
  process: publicQuery
    .input(
      z.object({
        // Structured operation from Phase 1
        operation: z.object({
          type: z.enum([
            "expense", "revenue", "purchase", "sale", "transfer", "debt",
            "loan", "advance", "salary", "rent", "invoice", "discount",
            "tax", "bank_reconcile", "deposit", "withdrawal", "unknown",
          ]),
          status: z.string().optional(),
          amount: z.object({
            value: z.number(),
            currency: z.string().default("SAR"),
            originalText: z.string().optional(),
            confidence: z.number().optional(),
          }).optional(),
          date: z.object({
            value: z.string().or(z.date()),
            originalText: z.string(),
            isApproximate: z.boolean().optional(),
            confidence: z.number().optional(),
          }).optional(),
          party: z.object({
            name: z.string(),
            type: z.enum(["customer", "vendor", "employee", "bank", "cash", "other"]),
            confidence: z.number().optional(),
          }).optional(),
          paymentMethod: z.string().optional(),
          description: z.string().optional(),
          reference: z.string().optional(),
          debitAccount: z.string().optional(),
          creditAccount: z.string().optional(),
          category: z.string().optional(),
          subcategory: z.string().optional(),
          tags: z.array(z.string()).optional(),
          taxInfo: z.record(z.string(), z.unknown()).optional(),
          items: z.array(z.object({
            description: z.string(),
            quantity: z.number(),
            unitPrice: z.number().optional(),
            totalAmount: z.number().optional(),
            discount: z.number().optional(),
            taxRate: z.number().optional(),
            account: z.string().optional(),
            category: z.string().optional(),
          })).optional(),
          missingFields: z.array(z.object({
            field: z.string(),
            question: z.string(),
            priority: z.enum(["required", "recommended", "optional"]),
            example: z.string().optional(),
          })).optional(),
          clarifyingQuestions: z.array(z.string()).optional(),
          confidence: z.number().optional(),
          rawExtraction: z.record(z.string(), z.unknown()).optional(),
        }),
        conversationId: z.number().int().positive().optional(),
        messageId: z.number().int().positive().optional(),
        userId: z.number().int().positive().optional(),
        context: z.record(z.string(), z.unknown()).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const engine = getAccountingEngine(input.context || {});

      // Build engine input
      const engineInput: AccountingEngineInput = {
        structuredOperation: {
          ...input.operation,
          date: input.operation.date ? {
            value: input.operation.date.value instanceof Date
              ? input.operation.date.value
              : new Date(input.operation.date.value),
            originalText: input.operation.date.originalText,
            isApproximate: input.operation.date.isApproximate || false,
            confidence: input.operation.date.confidence || 0.9,
          } : undefined,
          amount: input.operation.amount ? {
            value: input.operation.amount.value,
            currency: input.operation.amount.currency || "SAR",
            originalText: input.operation.amount.originalText || "",
            confidence: input.operation.amount.confidence || 0.9,
          } : undefined,
          paymentMethod: input.operation.paymentMethod as "cash" | "bank_transfer" | "credit_card" | "debit_card" | "check" | "online_payment" | "crypto" | "unknown" | undefined,
          status: (input.operation.status || "draft") as "draft" | "pending_info" | "ready" | "approved" | "rejected" | "cancelled",
          missingFields: input.operation.missingFields || [],
          clarifyingQuestions: input.operation.clarifyingQuestions || [],
          items: input.operation.items || [],
          rawExtraction: input.operation.rawExtraction || {},
        } as unknown as import("../../types/accounting").StructuredOperation,
        conversationId: input.conversationId,
        messageId: input.messageId,
        userId: input.userId,
      };

      // Process through engine
      const result = await engine.process(engineInput);

      return {
        transaction: {
          ...result.transaction,
          validationResult: {
            ...result.transaction.validationResult,
            checkedAt: result.transaction.validationResult.checkedAt,
          },
        },
        missingDataRequests: result.missingDataRequests,
        conflicts: result.conflicts,
        suggestedActions: result.suggestedActions,
        processingTimeMs: result.processingTimeMs,
        readyForApproval: result.transaction.status === "ready" && result.conflicts.length === 0,
      };
    }),

  // Validate a transaction
  validate: publicQuery
    .input(
      z.object({
        entries: z.array(z.object({
          accountCode: z.string(),
          entryType: z.enum(["debit", "credit"]),
          amount: z.number(),
        })),
        operation: z.object({
          type: z.string(),
          amount: z.object({
            value: z.number(),
            currency: z.string(),
          }).optional(),
          party: z.object({
            name: z.string(),
            type: z.string(),
          }).optional(),
          date: z.object({
            value: z.string().or(z.date()),
          }).optional(),
          description: z.string().optional(),
          reference: z.string().optional(),
          paymentMethod: z.string().optional(),
          taxInfo: z.record(z.string(), z.unknown()).optional(),
        }),
      })
    )
    .mutation(async ({ input }) => {
      const validation = validateTransaction({
        entries: input.entries,
        operation: input.operation as import("../../types/accounting").StructuredOperation,
      });

      return {
        ...validation,
        summary: getValidationSummary(validation),
      };
    }),

  // Check if ready for approval
  checkReady: publicQuery
    .input(
      z.object({
        entries: z.array(z.object({
          accountCode: z.string(),
          entryType: z.enum(["debit", "credit"]),
          amount: z.number(),
        })),
        operation: z.object({
          type: z.string(),
          amount: z.object({ value: z.number() }).optional(),
        }),
      })
    )
    .mutation(async ({ input }) => {
      const result = isReadyForApproval({
        entries: input.entries,
        operation: input.operation as import("../../types/accounting").StructuredOperation,
      });

      return result;
    }),

  // Detect conflicts
  detectConflicts: publicQuery
    .input(
      z.object({
        operation: z.record(z.string(), z.unknown()),
        entries: z.array(z.object({
          accountCode: z.string(),
          entryType: z.enum(["debit", "credit"]),
          amount: z.number(),
        })),
        previousTransactions: z.array(z.object({
          id: z.number(),
          reference: z.string(),
          amount: z.string(),
          transactionDate: z.string().or(z.date()),
          partyName: z.string().optional(),
        })).optional(),
        existingEntities: z.array(z.object({
          id: z.number(),
          name: z.string(),
          entityType: z.string(),
          aliases: z.array(z.string()).optional(),
        })).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const conflicts = detectConflicts({
        operation: input.operation as import("../../types/accounting").StructuredOperation,
        entries: input.entries,
        existingTransactions: input.previousTransactions || [],
        existingEntities: input.existingEntities || [],
      });

      return { conflicts, count: conflicts.length };
    }),

  // Get decision trace
  getDecisionTrace: publicQuery
    .input(z.object({ traceId: z.string() }))
    .query(async ({ input }) => {
      // In a real implementation, this would fetch from DB
      // For now, return placeholder
      return {
        traceId: input.traceId,
        message: "Decision traces are stored with transactions",
      };
    }),

  // Get missing fields for operation type
  getMissingFields: publicQuery
    .input(z.object({ operationType: z.string() }))
    .query(async ({ input }) => {
      const rules = getMissingFieldRules(input.operationType as import("../../types/accounting").OperationType);
      return { rules, count: rules.length };
    }),

  // Chart of Accounts
  getChartOfAccounts: publicQuery
    .input(z.object({
      category: z.string().optional(),
      search: z.string().optional(),
    }).optional())
    .query(async ({ input }) => {
      let accounts = getFullChartOfAccounts();

      if (input?.category) {
        accounts = accounts.filter((a) => a.category === input.category);
      }

      if (input?.search) {
        accounts = searchAccounts(input.search);
      }

      return accounts;
    }),

  getAccount: publicQuery
    .input(z.object({ code: z.string() }))
    .query(async ({ input }) => {
      return findAccount(input.code);
    }),

  // Save transaction to database
  saveTransaction: publicQuery
    .input(
      z.object({
        transaction: z.record(z.string(), z.unknown()),
        userId: z.number().int().positive(),
        conversationId: z.number().int().positive().optional(),
        messageId: z.number().int().positive().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      const tx = input.transaction as Record<string, unknown>;
      const entries = (tx.entries as Array<Record<string, unknown>>) || [];

      // Insert main operation
      const result = await db.insert(accountingOperations).values({
        conversationId: input.conversationId || 0,
        messageId: input.messageId || 0,
        userId: input.userId,
        operationType: (tx.operationType as string) || "unknown",
        status: (tx.status as string) || "draft",
        amount: String(tx.totalDebit || 0),
        currency: (tx.currency as string) || "SAR",
        transactionDate: tx.transactionDate ? new Date(tx.transactionDate as string) : new Date(),
        partyType: tx.partyType as string | undefined,
        partyName: tx.partyName as string | undefined,
        description: tx.description as string | undefined,
        reference: tx.reference as string | undefined,
        category: tx.category as string | undefined,
        subcategory: tx.subcategory as string | undefined,
        tags: tx.tags || [],
        rawExtraction: tx.rawExtraction || {},
        missingFields: (tx.missingDataRequests as string[]) || [],
      });

      const operationId = Number(result[0].insertId);

      // Insert line items
      for (const entry of entries) {
        await db.insert(operationItems).values({
          operationId,
          itemDescription: (entry.description as string) || (entry.accountName as string) || "",
          quantity: "1",
          totalAmount: String(entry.amount || 0),
          account: (entry.accountCode as string) || "",
          category: (entry.accountName as string) || "",
        });
      }

      // Audit log
      await db.insert(auditLogs).values({
        userId: input.userId,
        conversationId: input.conversationId || 0,
        operationId,
        action: "operation_created",
        severity: "info",
        details: {
          operationType: tx.operationType,
          status: tx.status,
          engineVersion: "2.0.0",
          entryCount: entries.length,
        },
      });

      // Fetch saved operation
      const saved = await db
        .select()
        .from(accountingOperations)
        .where(eq(accountingOperations.id, operationId))
        .limit(1);

      return saved[0];
    }),

  // Get engine status
  status: publicQuery.query(() => {
    return {
      engine: "mizan-accounting-engine",
      version: "2.0.0",
      phase: "Phase 2 - Accounting Intelligence Engine",
      status: "active",
      features: [
        "account_mapping",
        "validation",
        "conflict_detection",
        "decision_tracing",
        "tax_calculation",
        "missing_data_detection",
        "chart_of_accounts",
      ],
      supportedOperations: [
        "expense", "revenue", "purchase", "sale", "transfer",
        "debt", "loan", "advance", "salary", "rent",
        "invoice", "discount", "tax", "bank_reconcile",
        "deposit", "withdrawal",
      ],
      chartOfAccountsSize: 78,
      rulesCount: 40,
    };
  }),
});

// Helper: Get validation summary
function getValidationSummary(validation: { isValid: boolean; errors: Array<{ message: string }>; warnings: Array<{ message: string }>; infos: Array<{ message: string }> }): string {
  const parts: string[] = [];

  if (validation.isValid && validation.warnings.length === 0) {
    parts.push("القيد صالح وكامل");
  } else if (validation.isValid) {
    parts.push(`القيد صالح مع ${validation.warnings.length} تحذيرات`);
  } else {
    parts.push(`القيد غير صالح: ${validation.errors.length} أخطاء`);
  }

  return parts.join("");
}
