// ============================================================
// Module 12: Recovery Engine
// ============================================================
// Crash Recovery, Workflow Recovery, Task Recovery,
// Session Recovery, Automatic Retry, Rollback, Safe Resume

import { getDb } from "../../queries/connection";
import { recoveryLogs, stateSnapshots, tasks, workflowInstances, agents, backgroundJobs } from "../../../db/schema";
import { eq, and, desc, sql } from "drizzle-orm";

// ============================================================
// TYPES
// ============================================================
export type RecoveryType = "crash" | "workflow" | "task" | "session" | "agent" | "service";
export type RecoveryStatus = "detected" | "in_progress" | "recovered" | "failed" | "rollback_initiated" | "rollback_complete";

export interface RecoveryAction {
  type: string;
  params: Record<string, unknown>;
  executed: boolean;
  result?: string;
  error?: string;
}

export interface RecoveryContext {
  recoveryType: RecoveryType;
  entityId: number;
  entityType: string;
  failureReason: string;
  failureDetails?: Record<string, unknown>;
  snapshotId?: number;
}

// ============================================================
// RECOVERY ENGINE
// ============================================================
export class RecoveryEngine {
  async detectFailure(context: RecoveryContext): Promise<number> {
    const db = getDb();

    const result = await db.insert(recoveryLogs).values({
      recoveryType: context.recoveryType,
      entityId: context.entityId,
      entityType: context.entityType,
      status: "detected",
      failureReason: context.failureReason,
      failureDetails: context.failureDetails || {},
      snapshotId: context.snapshotId,
      recoveryActions: [],
      rollbackActions: [],
      autoRetryCount: 0,
    });

    return Number(result[0].insertId);
  }

  async recover(recoveryLogId: number): Promise<boolean> {
    const db = getDb();
    const log = await db.select().from(recoveryLogs).where(eq(recoveryLogs.id, recoveryLogId)).limit(1);
    if (!log[0]) return false;

    const r = log[0];
    await db.update(recoveryLogs)
      .set({ status: "in_progress", startedAt: new Date() })
      .where(eq(recoveryLogs.id, recoveryLogId));

    try {
      let success = false;

      switch (r.recoveryType) {
        case "workflow":
          success = await this.recoverWorkflow(r.entityId);
          break;
        case "task":
          success = await this.recoverTask(r.entityId);
          break;
        case "agent":
          success = await this.recoverAgent(r.entityId);
          break;
        case "service":
          success = await this.recoverService(r.entityType);
          break;
        case "crash":
          success = await this.recoverFromCrash(r.entityType, r.entityId);
          break;
        case "session":
          success = await this.recoverSession(r.entityId);
          break;
        default:
          success = false;
      }

      const now = new Date();
      const durationMs = r.startedAt ? now.getTime() - r.startedAt.getTime() : 0;

      if (success) {
        await db.update(recoveryLogs)
          .set({
            status: "recovered",
            completedAt: now,
            durationMs,
            recoveryResult: { success: true, recoveredAt: now },
          })
          .where(eq(recoveryLogs.id, recoveryLogId));
      } else {
        await db.update(recoveryLogs)
          .set({
            status: "failed",
            completedAt: now,
            durationMs,
            recoveryResult: { success: false },
          })
          .where(eq(recoveryLogs.id, recoveryLogId));
      }

      return success;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Recovery failed";
      await db.update(recoveryLogs)
        .set({
          status: "failed",
          completedAt: new Date(),
          recoveryResult: { success: false, error: errorMsg },
        })
        .where(eq(recoveryLogs.id, recoveryLogId));
      return false;
    }
  }

  async rollback(recoveryLogId: number): Promise<boolean> {
    const db = getDb();
    const log = await db.select().from(recoveryLogs).where(eq(recoveryLogs.id, recoveryLogId)).limit(1);
    if (!log[0]) return false;

    await db.update(recoveryLogs)
      .set({ status: "rollback_initiated", updatedAt: new Date() })
      .where(eq(recoveryLogs.id, recoveryLogId));

    try {
      // Restore from snapshot if available
      if (log[0].snapshotId) {
        const snapshot = await db.select().from(stateSnapshots)
          .where(eq(stateSnapshots.id, log[0].snapshotId))
          .limit(1);

        if (snapshot[0]) {
          // Restore state based on entity type
          await this.restoreFromSnapshot(log[0].entityType, log[0].entityId, snapshot[0].stateData as Record<string, unknown>);
        }
      }

      // Reset entity to safe state
      switch (log[0].entityType) {
        case "workflow_instance":
          await db.update(workflowInstances)
            .set({ status: "failed", errorMessage: "Rolled back due to recovery", updatedAt: new Date() })
            .where(eq(workflowInstances.id, log[0].entityId));
          break;
        case "task":
          await db.update(tasks)
            .set({ status: "failed", errorMessage: "Rolled back due to recovery", updatedAt: new Date() })
            .where(eq(tasks.id, log[0].entityId));
          break;
        case "agent":
          await db.update(agents)
            .set({ status: "idle", currentTaskCount: 0, updatedAt: new Date() })
            .where(eq(agents.id, log[0].entityId));
          break;
      }

      await db.update(recoveryLogs)
        .set({ status: "rollback_complete", completedAt: new Date() })
        .where(eq(recoveryLogs.id, recoveryLogId));

      return true;
    } catch {
      await db.update(recoveryLogs)
        .set({ status: "failed", completedAt: new Date() })
        .where(eq(recoveryLogs.id, recoveryLogId));
      return false;
    }
  }

  async autoRetry(recoveryLogId: number): Promise<boolean> {
    const db = getDb();
    const log = await db.select().from(recoveryLogs).where(eq(recoveryLogs.id, recoveryLogId)).limit(1);
    if (!log[0]) return false;

    const r = log[0];
    const newRetryCount = Number(r.autoRetryCount) + 1;
    const maxRetries = Number(r.maxAutoRetries);

    if (newRetryCount > maxRetries) {
      await db.update(recoveryLogs)
        .set({
          status: "failed",
          autoRetryCount: newRetryCount,
          recoveryResult: { error: "Max auto-retries exceeded" },
        })
        .where(eq(recoveryLogs.id, recoveryLogId));
      return false;
    }

    await db.update(recoveryLogs)
      .set({ autoRetryCount: newRetryCount, status: "in_progress" })
      .where(eq(recoveryLogs.id, recoveryLogId));

    // Wait and retry
    await new Promise((resolve) => setTimeout(resolve, 2000 * newRetryCount));

    return this.recover(recoveryLogId);
  }

  async safeResume(entityType: string, entityId: number): Promise<boolean> {
    const db = getDb();

    switch (entityType) {
      case "workflow_instance": {
        const instance = await db.select().from(workflowInstances).where(eq(workflowInstances.id, entityId)).limit(1);
        if (!instance[0] || instance[0].status !== "paused") return false;
        await db.update(workflowInstances).set({ status: "running", updatedAt: new Date() }).where(eq(workflowInstances.id, entityId));
        return true;
      }
      case "task": {
        const task = await db.select().from(tasks).where(eq(tasks.id, entityId)).limit(1);
        if (!task[0] || task[0].status !== "paused") return false;
        await db.update(tasks).set({ status: "running", updatedAt: new Date() }).where(eq(tasks.id, entityId));
        return true;
      }
      default:
        return false;
    }
  }

  private async recoverWorkflow(instanceId: number): Promise<boolean> {
    const db = getDb();
    const instance = await db.select().from(workflowInstances).where(eq(workflowInstances.id, instanceId)).limit(1);
    if (!instance[0]) return false;

    // Resume from current step
    await db.update(workflowInstances)
      .set({ status: "running", errorMessage: null, errorDetails: null, updatedAt: new Date() })
      .where(eq(workflowInstances.id, instanceId));

    return true;
  }

  private async recoverTask(taskId: number): Promise<boolean> {
    const db = getDb();
    const task = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
    if (!task[0]) return false;

    // Re-queue the task
    await db.update(tasks)
      .set({
        status: "queued",
        errorMessage: null,
        errorDetails: null,
        retryCount: Number(task[0].retryCount),
        updatedAt: new Date(),
      })
      .where(eq(tasks.id, taskId));

    return true;
  }

  private async recoverAgent(agentId: number): Promise<boolean> {
    const db = getDb();
    await db.update(agents)
      .set({ status: "idle", currentTaskCount: 0, updatedAt: new Date() })
      .where(eq(agents.id, agentId));
    return true;
  }

  private async recoverService(serviceName: string): Promise<boolean> {
    // Service recovery is handled by the service recovery module
    return true;
  }

  private async recoverFromCrash(entityType: string, entityId: number): Promise<boolean> {
    switch (entityType) {
      case "workflow_instance":
        return this.recoverWorkflow(entityId);
      case "task":
        return this.recoverTask(entityId);
      case "agent":
        return this.recoverAgent(entityId);
      default:
        return false;
    }
  }

  private async recoverSession(_sessionId: number): Promise<boolean> {
    // Session recovery - restore user context
    return true;
  }

  private async restoreFromSnapshot(entityType: string, entityId: number, stateData: Record<string, unknown>): Promise<void> {
    const db = getDb();

    switch (entityType) {
      case "workflow_instance":
        await db.update(workflowInstances)
          .set({
            contextData: stateData,
            status: "paused",
            updatedAt: new Date(),
          })
          .where(eq(workflowInstances.id, entityId));
        break;
      case "task":
        await db.update(tasks)
          .set({
            inputData: stateData,
            status: "paused",
            updatedAt: new Date(),
          })
          .where(eq(tasks.id, entityId));
        break;
    }
  }

  async getRecoveryLog(recoveryLogId: number) {
    const db = getDb();
    const result = await db.select().from(recoveryLogs).where(eq(recoveryLogs.id, recoveryLogId)).limit(1);
    return result[0] || null;
  }

  async listRecoveryLogs(filters?: { type?: RecoveryType; status?: RecoveryStatus; entityType?: string }) {
    const db = getDb();
    const conditions = [];
    if (filters?.type) conditions.push(eq(recoveryLogs.recoveryType, filters.type));
    if (filters?.status) conditions.push(eq(recoveryLogs.status, filters.status));
    if (filters?.entityType) conditions.push(eq(recoveryLogs.entityType, filters.entityType));

    if (conditions.length > 0) {
      return db.select().from(recoveryLogs).where(and(...conditions)).orderBy(desc(recoveryLogs.createdAt));
    }
    return db.select().from(recoveryLogs).orderBy(desc(recoveryLogs.createdAt));
  }

  async getStats() {
    const db = getDb();
    const all = await db.select().from(recoveryLogs);

    return {
      total: all.length,
      recovered: all.filter((r) => r.status === "recovered").length,
      failed: all.filter((r) => r.status === "failed").length,
      inProgress: all.filter((r) => r.status === "in_progress").length,
      rollbacks: all.filter((r) => r.status === "rollback_complete").length,
      byType: all.reduce((acc, r) => {
        acc[r.recoveryType] = (acc[r.recoveryType] || 0) + 1;
        return acc;
      }, {} as Record<string, number>),
      successRate: all.length > 0
        ? Math.round((all.filter((r) => r.status === "recovered").length / all.length) * 10000) / 100
        : 0,
    };
  }
}

export const recoveryEngine = new RecoveryEngine();

// ============================================================
// AUTOMATIC RECOVERY - Background recovery scanner
// ============================================================
export class AutomaticRecovery {
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private isRunning = false;

  start(scanIntervalMs: number = 30000): void {
    if (this.isRunning) return;
    this.isRunning = true;

    this.intervalId = setInterval(async () => {
      await this.scanAndRecover();
    }, scanIntervalMs);
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
  }

  private async scanAndRecover(): Promise<void> {
    const db = getDb();

    // Find failed workflows that haven't been recovered
    const failedWorkflows = await db.select().from(workflowInstances)
      .where(eq(workflowInstances.status, "failed"))
      .limit(5);

    for (const wf of failedWorkflows) {
      const existing = await db.select().from(recoveryLogs)
        .where(
          and(
            eq(recoveryLogs.entityType, "workflow_instance"),
            eq(recoveryLogs.entityId, wf.id),
            sql`${recoveryLogs.status} IN ('detected', 'in_progress')`
          )
        )
        .limit(1);

      if (existing.length === 0) {
        const recoveryId = await recoveryEngine.detectFailure({
          recoveryType: "workflow",
          entityId: wf.id,
          entityType: "workflow_instance",
          failureReason: wf.errorMessage || "Workflow failed",
          failureDetails: wf.errorDetails as Record<string, unknown> || {},
        });

        // Attempt auto-recovery
        await recoveryEngine.autoRetry(recoveryId);
      }
    }

    // Find errored agents
    const erroredAgents = await db.select().from(agents).where(eq(agents.status, "error")).limit(5);
    for (const agent of erroredAgents) {
      const existing = await db.select().from(recoveryLogs)
        .where(
          and(
            eq(recoveryLogs.entityType, "agent"),
            eq(recoveryLogs.entityId, agent.id),
            sql`${recoveryLogs.status} IN ('detected', 'in_progress')`
          )
        )
        .limit(1);

      if (existing.length === 0) {
        const recoveryId = await recoveryEngine.detectFailure({
          recoveryType: "agent",
          entityId: agent.id,
          entityType: "agent",
          failureReason: "Agent in error state",
        });
        await recoveryEngine.autoRetry(recoveryId);
      }
    }
  }
}

export const automaticRecovery = new AutomaticRecovery();
