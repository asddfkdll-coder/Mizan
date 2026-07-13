// ============================================================
// Phase 5: Rules Router
// ============================================================

import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { rulesEngine } from "../core/rules";
import { getDb } from "../queries/connection";
import { rules } from "../../db/schema";
import { eq, and, desc } from "drizzle-orm";

export const rulesRouter = createRouter({
  create: publicQuery
    .input(z.object({
      name: z.string().min(1).max(255),
      description: z.string().optional(),
      ruleType: z.enum(["business", "accounting", "validation", "execution", "scheduling", "permission", "custom"]),
      priority: z.number().int().optional(),
      condition: z.array(z.object({
        field: z.string(),
        operator: z.enum(["eq", "ne", "gt", "lt", "gte", "lte", "in", "contains", "exists", "regex"]),
        value: z.unknown(),
      })),
      action: z.array(z.object({ type: z.string(), params: z.record(z.unknown()) })),
      onViolation: z.enum(["block", "warn", "log", "notify", "escalate"]).optional(),
      effectiveFrom: z.string().optional(),
      effectiveTo: z.string().optional(),
      appliesTo: z.array(z.string()).optional(),
      tags: z.array(z.string()).optional(),
      createdBy: z.number().int().positive().optional(),
    }))
    .mutation(async ({ input }) => {
      const ruleId = await rulesEngine.createRule({
        ...input,
        effectiveFrom: input.effectiveFrom ? new Date(input.effectiveFrom) : undefined,
        effectiveTo: input.effectiveTo ? new Date(input.effectiveTo) : undefined,
      });
      return rulesEngine.getRule(ruleId);
    }),

  getById: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => rulesEngine.getRule(input.id)),

  list: publicQuery
    .input(z.object({
      type: z.enum(["business", "accounting", "validation", "execution", "scheduling", "permission", "custom"]).optional(),
      status: z.enum(["active", "inactive", "draft", "deprecated"]).optional(),
      search: z.string().optional(),
      limit: z.number().int().default(50),
    }).optional())
    .query(async ({ input }) => rulesEngine.listRules(input)),

  activate: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await rulesEngine.activateRule(input.id);
      return { success: true };
    }),

  deactivate: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await rulesEngine.deactivateRule(input.id);
      return { success: true };
    }),

  deprecate: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await rulesEngine.deprecateRule(input.id);
      return { success: true };
    }),

  clone: publicQuery
    .input(z.object({ id: z.number().int().positive(), newName: z.string().optional(), createdBy: z.number().int().positive().optional() }))
    .mutation(async ({ input }) => {
      const newId = await rulesEngine.cloneRule(input.id, input.newName, input.createdBy);
      return rulesEngine.getRule(newId);
    }),

  evaluate: publicQuery
    .input(z.object({
      ruleId: z.number().int().positive(),
      context: z.object({
        entityType: z.string(),
        entityId: z.number().optional(),
        data: z.record(z.unknown()),
        userId: z.number().optional(),
      }),
    }))
    .mutation(async ({ input }) => {
      const result = await rulesEngine.evaluateSingleRule(input.ruleId, {
        ...input.context,
        timestamp: new Date(),
      });
      return result;
    }),

  evaluateAll: publicQuery
    .input(z.object({
      context: z.object({
        entityType: z.string(),
        entityId: z.number().optional(),
        data: z.record(z.unknown()),
        userId: z.number().optional(),
      }),
      ruleType: z.enum(["business", "accounting", "validation", "execution", "scheduling", "permission", "custom"]).optional(),
    }))
    .mutation(async ({ input }) => {
      const results = await rulesEngine.evaluateRules({
        ...input.context,
        timestamp: new Date(),
      }, input.ruleType);
      return results;
    }),

  getStats: publicQuery.query(async () => rulesEngine.getStats()),
});
