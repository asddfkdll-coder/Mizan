// ============================================================
// Accounting Operations Router
// Handles accounting operations CRUD and approval workflow
// ============================================================

import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { getDb } from "../queries/connection";
import { accountingOperations, operationItems, auditLogs } from "../../db/schema";
import { eq, and, desc, sql, gte, lte } from "drizzle-orm";

export const accountingRouter = createRouter({
  // Create a new accounting operation
  create: publicQuery
    .input(
      z.object({
        conversationId: z.number().int().positive(),
        messageId: z.number().int().positive(),
        userId: z.number().int().positive(),
        operationType: z.enum([
          "expense", "revenue", "purchase", "sale", "transfer", "debt",
          "loan", "advance", "salary", "rent", "invoice", "discount",
          "tax", "bank_reconcile", "deposit", "withdrawal", "unknown",
        ]),
        amount: z.string().optional(),
        currency: z.string().default("SAR"),
        transactionDate: z.string().optional(),
        partyType: z.enum(["customer", "vendor", "employee", "bank", "cash", "other"]).optional(),
        partyName: z.string().max(255).optional(),
        debitAccount: z.string().max(255).optional(),
        creditAccount: z.string().max(255).optional(),
        description: z.string().optional(),
        reference: z.string().max(255).optional(),
        category: z.string().max(255).optional(),
        tags: z.array(z.string()).default([]),
        rawExtraction: z.record(z.string(), z.unknown()).default({}),
        missingFields: z.array(z.string()).default([]),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();

      const result = await db.insert(accountingOperations).values({
        conversationId: input.conversationId,
        messageId: input.messageId,
        userId: input.userId,
        operationType: input.operationType,
        status: input.missingFields.length > 0 ? "pending_info" : "draft",
        amount: input.amount,
        currency: input.currency,
        transactionDate: input.transactionDate ? new Date(input.transactionDate) : new Date(),
        partyType: input.partyType,
        partyName: input.partyName,
        debitAccount: input.debitAccount,
        creditAccount: input.creditAccount,
        description: input.description,
        reference: input.reference,
        category: input.category,
        tags: input.tags,
        rawExtraction: input.rawExtraction,
        missingFields: input.missingFields,
      });

      const insertedId = Number(result[0].insertId);

      // Log creation
      await db.insert(auditLogs).values({
        userId: input.userId,
        conversationId: input.conversationId,
        operationId: insertedId,
        action: "operation_created",
        severity: "info",
        details: {
          operationType: input.operationType,
          amount: input.amount,
          hasMissingFields: input.missingFields.length > 0,
        },
      });

      const operation = await db
        .select()
        .from(accountingOperations)
        .where(eq(accountingOperations.id, insertedId))
        .limit(1);

      return operation[0];
    }),

  // Get operation by ID
  getById: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => {
      const db = getDb();
      const operation = await db
        .select()
        .from(accountingOperations)
        .where(eq(accountingOperations.id, input.id))
        .limit(1);

      if (!operation[0]) return null;

      // Get line items
      const items = await db
        .select()
        .from(operationItems)
        .where(eq(operationItems.operationId, input.id));

      return {
        ...operation[0],
        items,
      };
    }),

  // List operations with filters
  list: publicQuery
    .input(
      z.object({
        userId: z.number().int().positive(),
        operationType: z.string().optional(),
        status: z.enum(["draft", "pending_info", "ready", "approved", "rejected", "cancelled"]).optional(),
        partyName: z.string().optional(),
        fromDate: z.string().optional(),
        toDate: z.string().optional(),
        limit: z.number().int().min(1).max(100).default(20),
        offset: z.number().int().min(0).default(0),
      })
    )
    .query(async ({ input }) => {
      const db = getDb();
      const conditions = [eq(accountingOperations.userId, input.userId)];

      if (input.operationType) {
        conditions.push(eq(accountingOperations.operationType, input.operationType as "expense"));
      }
      if (input.status) {
        conditions.push(eq(accountingOperations.status, input.status));
      }
      if (input.partyName) {
        conditions.push(sql`${accountingOperations.partyName} LIKE ${`%${input.partyName}%`}`);
      }
      if (input.fromDate) {
        conditions.push(gte(accountingOperations.transactionDate, new Date(input.fromDate)));
      }
      if (input.toDate) {
        conditions.push(lte(accountingOperations.transactionDate, new Date(input.toDate)));
      }

      const result = await db
        .select()
        .from(accountingOperations)
        .where(and(...conditions))
        .orderBy(desc(accountingOperations.createdAt))
        .limit(input.limit)
        .offset(input.offset);

      return result;
    }),

  // Update operation
  update: publicQuery
    .input(
      z.object({
        id: z.number().int().positive(),
        amount: z.string().optional(),
        currency: z.string().optional(),
        transactionDate: z.string().optional(),
        partyType: z.enum(["customer", "vendor", "employee", "bank", "cash", "other"]).optional(),
        partyName: z.string().max(255).optional(),
        debitAccount: z.string().max(255).optional(),
        creditAccount: z.string().max(255).optional(),
        description: z.string().optional(),
        reference: z.string().max(255).optional(),
        category: z.string().max(255).optional(),
        tags: z.array(z.string()).optional(),
        missingFields: z.array(z.string()).optional(),
        missingFieldsResolved: z.boolean().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      const { id, ...updates } = input;

      const updateData: Record<string, unknown> = { ...updates, updatedAt: new Date() };
      if (updates.transactionDate) {
        updateData.transactionDate = new Date(updates.transactionDate);
      }

      await db
        .update(accountingOperations)
        .set(updateData)
        .where(eq(accountingOperations.id, id));

      const updated = await db
        .select()
        .from(accountingOperations)
        .where(eq(accountingOperations.id, id))
        .limit(1);

      // Log update
      await db.insert(auditLogs).values({
        userId: updated[0].userId,
        conversationId: updated[0].conversationId,
        operationId: id,
        action: "operation_updated",
        severity: "info",
        details: { updatedFields: Object.keys(updates) },
      });

      return updated[0];
    }),

  // Approve operation
  approve: publicQuery
    .input(
      z.object({
        id: z.number().int().positive(),
        userId: z.number().int().positive(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();

      await db
        .update(accountingOperations)
        .set({
          status: "approved",
          reviewedBy: input.userId,
          reviewedAt: new Date(),
          approvalNotes: input.notes,
          updatedAt: new Date(),
        })
        .where(eq(accountingOperations.id, input.id));

      const updated = await db
        .select()
        .from(accountingOperations)
        .where(eq(accountingOperations.id, input.id))
        .limit(1);

      // Log approval
      await db.insert(auditLogs).values({
        userId: input.userId,
        conversationId: updated[0].conversationId,
        operationId: input.id,
        action: "operation_approved",
        severity: "info",
        details: { notes: input.notes },
      });

      return updated[0];
    }),

  // Reject operation
  reject: publicQuery
    .input(
      z.object({
        id: z.number().int().positive(),
        userId: z.number().int().positive(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();

      await db
        .update(accountingOperations)
        .set({
          status: "rejected",
          reviewedBy: input.userId,
          reviewedAt: new Date(),
          approvalNotes: input.notes,
          updatedAt: new Date(),
        })
        .where(eq(accountingOperations.id, input.id));

      const updated = await db
        .select()
        .from(accountingOperations)
        .where(eq(accountingOperations.id, input.id))
        .limit(1);

      // Log rejection
      await db.insert(auditLogs).values({
        userId: input.userId,
        conversationId: updated[0].conversationId,
        operationId: input.id,
        action: "operation_rejected",
        severity: "warning",
        details: { notes: input.notes },
      });

      return updated[0];
    }),

  // Add line item to operation
  addItem: publicQuery
    .input(
      z.object({
        operationId: z.number().int().positive(),
        itemDescription: z.string().min(1).max(500),
        quantity: z.string().default("1"),
        unitPrice: z.string().optional(),
        totalAmount: z.string().optional(),
        discount: z.string().optional(),
        taxRate: z.string().optional(),
        account: z.string().optional(),
        category: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();

      const result = await db.insert(operationItems).values({
        operationId: input.operationId,
        itemDescription: input.itemDescription,
        quantity: input.quantity,
        unitPrice: input.unitPrice,
        totalAmount: input.totalAmount,
        discount: input.discount || "0",
        taxRate: input.taxRate || "0",
        account: input.account,
        category: input.category,
      });

      const insertedId = Number(result[0].insertId);
      const item = await db
        .select()
        .from(operationItems)
        .where(eq(operationItems.id, insertedId))
        .limit(1);

      return item[0];
    }),

  // Statistics
  stats: publicQuery
    .input(z.object({ userId: z.number().int().positive() }))
    .query(async ({ input }) => {
      const db = getDb();

      const totalResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(accountingOperations)
        .where(eq(accountingOperations.userId, input.userId));

      const byTypeResult = await db
        .select({
          type: accountingOperations.operationType,
          count: sql<number>`count(*)`,
        })
        .from(accountingOperations)
        .where(eq(accountingOperations.userId, input.userId))
        .groupBy(accountingOperations.operationType);

      const byStatusResult = await db
        .select({
          status: accountingOperations.status,
          count: sql<number>`count(*)`,
        })
        .from(accountingOperations)
        .where(eq(accountingOperations.userId, input.userId))
        .groupBy(accountingOperations.status);

      return {
        total: totalResult[0]?.count || 0,
        byType: byTypeResult,
        byStatus: byStatusResult,
      };
    }),
});
