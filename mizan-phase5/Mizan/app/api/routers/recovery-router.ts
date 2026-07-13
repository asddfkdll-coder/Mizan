// ============================================================
// Phase 5: Recovery Router
// ============================================================

import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { recoveryEngine, automaticRecovery } from "../core/recovery";
import { stateManager } from "../core/state";
import { getDb } from "../queries/connection";
import { recoveryLogs, stateSnapshots } from "../../db/schema";
import { eq, and, desc } from "drizzle-orm";

export const recoveryRouter = createRouter({
  // Detect failure
  detectFailure: publicQuery
    .input(z.object({
      recoveryType: z.enum(["crash", "workflow", "task", "session", "agent", "service"]),
      entityId: z.number().int().positive(),
      entityType: z.string(),
      failureReason: z.string(),
      failureDetails: z.record(z.unknown()).optional(),
      snapshotId: z.number().int().positive().optional(),
    }))
    .mutation(async ({ input }) => {
      const recoveryLogId = await recoveryEngine.detectFailure(input);
      return { recoveryLogId };
    }),

  // Recover
  recover: publicQuery
    .input(z.object({ recoveryLogId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const success = await recoveryEngine.recover(input.recoveryLogId);
      return { success };
    }),

  // Rollback
  rollback: publicQuery
    .input(z.object({ recoveryLogId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const success = await recoveryEngine.rollback(input.recoveryLogId);
      return { success };
    }),

  // Auto retry
  autoRetry: publicQuery
    .input(z.object({ recoveryLogId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const success = await recoveryEngine.autoRetry(input.recoveryLogId);
      return { success };
    }),

  // Safe resume
  safeResume: publicQuery
    .input(z.object({
      entityType: z.string(),
      entityId: z.number().int().positive(),
    }))
    .mutation(async ({ input }) => {
      const success = await recoveryEngine.safeResume(input.entityType, input.entityId);
      return { success };
    }),

  // State snapshots
  createSnapshot: publicQuery
    .input(z.object({
      snapshotType: z.enum(["application", "workflow", "agent", "task", "execution", "recovery"]),
      entityId: z.number().int().positive().optional(),
      entityType: z.string(),
      stateData: z.record(z.unknown()),
      metadata: z.record(z.unknown()).optional(),
    }))
    .mutation(async ({ input }) => {
      const snapshotId = await stateManager.persist(input);
      return { snapshotId };
    }),

  restoreSnapshot: publicQuery
    .input(z.object({
      snapshotType: z.enum(["application", "workflow", "agent", "task", "execution", "recovery"]),
      entityId: z.number().int().positive(),
      entityType: z.string(),
    }))
    .mutation(async ({ input }) => {
      const state = await stateManager.restore(input.snapshotType, input.entityId, input.entityType);
      return { state };
    }),

  diffSnapshots: publicQuery
    .input(z.object({ snapshotId1: z.number().int().positive(), snapshotId2: z.number().int().positive() }))
    .query(async ({ input }) => stateManager.diffSnapshots(input.snapshotId1, input.snapshotId2)),

  verifyIntegrity: publicQuery
    .input(z.object({ snapshotId: z.number().int().positive() }))
    .query(async ({ input }) => ({ valid: await stateManager.verifyIntegrity(input.snapshotId) })),

  // Queries
  getRecoveryLog: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => recoveryEngine.getRecoveryLog(input.id)),

  listRecoveryLogs: publicQuery
    .input(z.object({
      type: z.enum(["crash", "workflow", "task", "session", "agent", "service"]).optional(),
      status: z.enum(["detected", "in_progress", "recovered", "failed", "rollback_initiated", "rollback_complete"]).optional(),
      entityType: z.string().optional(),
      limit: z.number().int().default(50),
    }).optional())
    .query(async ({ input }) => recoveryEngine.listRecoveryLogs(input)),

  getStats: publicQuery.query(async () => recoveryEngine.getStats()),

  // Auto recovery control
  startAutoRecovery: publicQuery
    .input(z.object({ intervalMs: z.number().int().default(30000) }).optional())
    .mutation(async ({ input }) => {
      automaticRecovery.start(input?.intervalMs);
      return { success: true };
    }),

  stopAutoRecovery: publicQuery
    .mutation(async () => {
      automaticRecovery.stop();
      return { success: true };
    }),
});
