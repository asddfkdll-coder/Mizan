// ============================================================
// Entity Router
// Manages accounting entities (customers, vendors, employees, accounts)
// ============================================================

import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { getDb } from "../queries/connection";
import { accountingEntities } from "../../db/schema";
import { eq, and, sql, desc } from "drizzle-orm";

export const entityRouter = createRouter({
  // Create a new entity
  create: publicQuery
    .input(
      z.object({
        userId: z.number().int().positive(),
        entityType: z.enum([
          "customer", "vendor", "employee", "account", "bank",
          "cash_box", "expense", "revenue", "asset", "liability", "other",
        ]),
        name: z.string().min(1).max(255),
        nameAliases: z.array(z.string()).default([]),
        code: z.string().max(100).optional(),
        phone: z.string().max(50).optional(),
        email: z.string().max(320).optional(),
        taxNumber: z.string().max(100).optional(),
        address: z.string().optional(),
        bankAccount: z.string().max(100).optional(),
        bankName: z.string().max(255).optional(),
        openingBalance: z.string().default("0"),
        metadata: z.record(z.string(), z.unknown()).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();

      const result = await db.insert(accountingEntities).values({
        userId: input.userId,
        entityType: input.entityType,
        name: input.name,
        nameAliases: input.nameAliases,
        code: input.code,
        phone: input.phone,
        email: input.email,
        taxNumber: input.taxNumber,
        address: input.address,
        bankAccount: input.bankAccount,
        bankName: input.bankName,
        openingBalance: input.openingBalance,
        currentBalance: input.openingBalance,
        metadata: input.metadata || {},
      });

      const insertedId = Number(result[0].insertId);
      const entity = await db
        .select()
        .from(accountingEntities)
        .where(eq(accountingEntities.id, insertedId))
        .limit(1);

      return entity[0];
    }),

  // Get entity by ID
  getById: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => {
      const db = getDb();
      const result = await db
        .select()
        .from(accountingEntities)
        .where(eq(accountingEntities.id, input.id))
        .limit(1);

      return result[0] || null;
    }),

  // List entities with filters
  list: publicQuery
    .input(
      z.object({
        userId: z.number().int().positive(),
        entityType: z.string().optional(),
        search: z.string().optional(),
        isActive: z.boolean().optional(),
        limit: z.number().int().min(1).max(100).default(20),
        offset: z.number().int().min(0).default(0),
      })
    )
    .query(async ({ input }) => {
      const db = getDb();
      const conditions = [eq(accountingEntities.userId, input.userId)];

      if (input.entityType) {
        conditions.push(eq(accountingEntities.entityType, input.entityType as "customer"));
      }
      if (input.isActive !== undefined) {
        conditions.push(eq(accountingEntities.isActive, input.isActive));
      }

      let query = db
        .select()
        .from(accountingEntities)
        .where(and(...conditions))
        .orderBy(desc(accountingEntities.createdAt))
        .limit(input.limit)
        .offset(input.offset);

      const result = await query;

      // Filter by search if provided
      if (input.search) {
        const search = input.search.toLowerCase();
        return result.filter(
          (e) =>
            e.name.toLowerCase().includes(search) ||
            e.code?.toLowerCase().includes(search) ||
            e.phone?.toLowerCase().includes(search) ||
            e.email?.toLowerCase().includes(search) ||
            (e.nameAliases as string[] | null)?.some((alias: string) => alias.toLowerCase().includes(search))
        );
      }

      return result;
    }),

  // Update entity
  update: publicQuery
    .input(
      z.object({
        id: z.number().int().positive(),
        name: z.string().min(1).max(255).optional(),
        nameAliases: z.array(z.string()).optional(),
        code: z.string().max(100).optional(),
        phone: z.string().max(50).optional(),
        email: z.string().max(320).optional(),
        taxNumber: z.string().max(100).optional(),
        address: z.string().optional(),
        bankAccount: z.string().max(100).optional(),
        bankName: z.string().max(255).optional(),
        openingBalance: z.string().optional(),
        currentBalance: z.string().optional(),
        isActive: z.boolean().optional(),
        metadata: z.record(z.string(), z.unknown()).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      const { id, ...updates } = input;

      await db
        .update(accountingEntities)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(accountingEntities.id, id));

      const updated = await db
        .select()
        .from(accountingEntities)
        .where(eq(accountingEntities.id, id))
        .limit(1);

      return updated[0];
    }),

  // Delete entity (soft delete by deactivating)
  delete: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await db
        .update(accountingEntities)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(accountingEntities.id, input.id));

      return { success: true };
    }),

  // Search entities by name (fuzzy)
  search: publicQuery
    .input(
      z.object({
        userId: z.number().int().positive(),
        query: z.string().min(1).max(255),
        entityType: z.string().optional(),
        limit: z.number().int().min(1).max(20).default(10),
      })
    )
    .query(async ({ input }) => {
      const db = getDb();
      const conditions = [
        eq(accountingEntities.userId, input.userId),
        eq(accountingEntities.isActive, true),
      ];

      if (input.entityType) {
        conditions.push(eq(accountingEntities.entityType, input.entityType as "customer"));
      }

      const result = await db
        .select()
        .from(accountingEntities)
        .where(and(...conditions))
        .limit(input.limit * 2);

      // Fuzzy search on name and aliases
      const searchTerms = input.query.toLowerCase().split(/\s+/);
      const scored = result.map((entity) => {
        const nameLower = entity.name.toLowerCase();
        const aliasesLower = (entity.nameAliases as string[] || []).map((a: string) => a.toLowerCase());

        let score = 0;
        for (const term of searchTerms) {
          if (nameLower.includes(term)) score += 3;
          if (aliasesLower.some((a: string) => a.includes(term))) score += 2;
          if (entity.code?.toLowerCase().includes(term)) score += 1;
        }

        // Exact match bonus
        if (nameLower === input.query.toLowerCase()) score += 5;

        return { entity, score };
      });

      scored.sort((a, b) => b.score - a.score);

      return scored
        .filter((s) => s.score > 0)
        .slice(0, input.limit)
        .map((s) => s.entity);
    }),

  // Statistics
  stats: publicQuery
    .input(z.object({ userId: z.number().int().positive() }))
    .query(async ({ input }) => {
      const db = getDb();

      const byType = await db
        .select({
          type: accountingEntities.entityType,
          count: sql<number>`count(*)`,
        })
        .from(accountingEntities)
        .where(eq(accountingEntities.userId, input.userId))
        .groupBy(accountingEntities.entityType);

      const total = byType.reduce((sum, t) => sum + t.count, 0);

      return { total, byType };
    }),
});
