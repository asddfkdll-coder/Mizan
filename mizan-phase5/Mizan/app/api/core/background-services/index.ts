// ============================================================
// Module 5: Background Services
// ============================================================
// Background Workers, Service Manager, Heartbeat, Health Check,
// Resource Monitor, Job Dispatcher, Worker Pool, Retry Manager, Service Recovery

import { getDb } from "../../queries/connection";
import { backgroundJobs, systemMetrics, agents } from "../../../db/schema";
import { eq, and, desc, sql, gte } from "drizzle-orm";

// ============================================================
// TYPES
// ============================================================
export type JobStatus = "pending" | "queued" | "running" | "completed" | "failed" | "cancelled" | "retrying";
export type JobPriority = "low" | "normal" | "high" | "critical";

export interface JobPayload {
  type: string;
  data: Record<string, unknown>;
}

export interface WorkerInfo {
  workerId: string;
  status: "idle" | "busy" | "error";
  currentJobId?: number;
  lastActivity: Date;
  totalJobsProcessed: number;
}

// ============================================================
// WORKER POOL
// ============================================================
export class WorkerPool {
  private workers: Map<string, WorkerInfo> = new Map();
  private maxWorkers: number;

  constructor(maxWorkers = 5) {
    this.maxWorkers = maxWorkers;
  }

  registerWorker(workerId: string): boolean {
    if (this.workers.size >= this.maxWorkers) return false;
    this.workers.set(workerId, {
      workerId,
      status: "idle",
      lastActivity: new Date(),
      totalJobsProcessed: 0,
    });
    return true;
  }

  unregisterWorker(workerId: string): void {
    this.workers.delete(workerId);
  }

  assignJob(workerId: string, jobId: number): boolean {
    const worker = this.workers.get(workerId);
    if (!worker || worker.status !== "idle") return false;

    worker.status = "busy";
    worker.currentJobId = jobId;
    worker.lastActivity = new Date();
    return true;
  }

  releaseWorker(workerId: string): void {
    const worker = this.workers.get(workerId);
    if (worker) {
      worker.status = "idle";
      worker.currentJobId = undefined;
      worker.totalJobsProcessed++;
      worker.lastActivity = new Date();
    }
  }

  getAvailableWorker(): string | undefined {
    for (const [id, worker] of this.workers) {
      if (worker.status === "idle") return id;
    }
    return undefined;
  }

  getWorkerCount(): number {
    return this.workers.size;
  }

  getBusyCount(): number {
    return Array.from(this.workers.values()).filter((w) => w.status === "busy").length;
  }

  getAllWorkers(): WorkerInfo[] {
    return Array.from(this.workers.values());
  }

  cleanupStaleWorkers(thresholdMinutes: number = 10): string[] {
    const removed: string[] = [];
    const threshold = Date.now() - thresholdMinutes * 60 * 1000;
    for (const [id, worker] of this.workers) {
      if (worker.lastActivity.getTime() < threshold && worker.status === "idle") {
        this.workers.delete(id);
        removed.push(id);
      }
    }
    return removed;
  }
}

export const workerPool = new WorkerPool();

// ============================================================
// JOB DISPATCHER
// ============================================================
export class JobDispatcher {
  async dispatchJob(payload: JobPayload, priority: JobPriority = "normal", queueName = "default", scheduledAt?: Date): Promise<number> {
    const db = getDb();

    const result = await db.insert(backgroundJobs).values({
      jobType: payload.type,
      queueName,
      status: scheduledAt && scheduledAt > new Date() ? "pending" : "queued",
      priority,
      payload: payload.data,
      scheduledAt: scheduledAt || null,
      maxAttempts: 3,
    });

    return Number(result[0].insertId);
  }

  async claimJob(workerId: string, queueName = "default"): Promise<typeof backgroundJobs.$inferSelect | null> {
    const db = getDb();

    // Find next available job
    const availableJobs = await db.select().from(backgroundJobs)
      .where(
        and(
          eq(backgroundJobs.queueName, queueName),
          eq(backgroundJobs.status, "queued"),
          sql`${backgroundJobs.scheduledAt} IS NULL OR ${backgroundJobs.scheduledAt} <= NOW()`
        )
      )
      .orderBy(
        sql`CASE priority WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END`,
        backgroundJobs.createdAt
      )
      .limit(1);

    if (!availableJobs[0]) return null;

    const job = availableJobs[0];

    // Mark as running and assign worker
    await db.update(backgroundJobs)
      .set({
        status: "running",
        workerId,
        attempts: Number(job.attempts) + 1,
        startedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(backgroundJobs.id, job.id));

    workerPool.assignJob(workerId, job.id);

    return { ...job, status: "running", workerId };
  }

  async completeJob(jobId: number, result?: Record<string, unknown>): Promise<void> {
    const db = getDb();
    await db.update(backgroundJobs)
      .set({
        status: "completed",
        result: result || {},
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(backgroundJobs.id, jobId));
  }

  async failJob(jobId: number, error: string): Promise<void> {
    const db = getDb();
    const job = await db.select().from(backgroundJobs).where(eq(backgroundJobs.id, jobId)).limit(1);
    if (!job[0]) return;

    const attempts = Number(job[0].attempts);
    const maxAttempts = Number(job[0].maxAttempts);

    if (attempts < maxAttempts) {
      // Retry
      await db.update(backgroundJobs)
        .set({
          status: "retrying",
          error,
          updatedAt: new Date(),
        })
        .where(eq(backgroundJobs.id, jobId));

      // Re-queue after delay
      setTimeout(async () => {
        await db.update(backgroundJobs)
          .set({ status: "queued", updatedAt: new Date() })
          .where(eq(backgroundJobs.id, jobId));
      }, Number(job[0].retryDelaySeconds || 60) * 1000);
    } else {
      // Final failure
      await db.update(backgroundJobs)
        .set({
          status: "failed",
          error,
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(backgroundJobs.id, jobId));
    }
  }

  async getQueueDepth(queueName = "default"): Promise<number> {
    const db = getDb();
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(backgroundJobs)
      .where(and(eq(backgroundJobs.queueName, queueName), eq(backgroundJobs.status, "queued")));
    return result[0]?.count || 0;
  }
}

export const jobDispatcher = new JobDispatcher();

// ============================================================
// SERVICE MANAGER
// ============================================================
export class ServiceManager {
  private services: Map<string, { name: string; status: "running" | "stopped" | "error"; startTime?: Date; error?: string }> = new Map();

  registerService(name: string): void {
    this.services.set(name, { name, status: "stopped" });
  }

  startService(name: string): boolean {
    const service = this.services.get(name);
    if (!service) return false;
    service.status = "running";
    service.startTime = new Date();
    service.error = undefined;
    return true;
  }

  stopService(name: string): boolean {
    const service = this.services.get(name);
    if (!service) return false;
    service.status = "stopped";
    return true;
  }

  markError(name: string, error: string): void {
    const service = this.services.get(name);
    if (service) {
      service.status = "error";
      service.error = error;
    }
  }

  getStatus(name: string) {
    return this.services.get(name);
  }

  getAllStatuses() {
    return Array.from(this.services.values());
  }

  isHealthy(): boolean {
    return Array.from(this.services.values()).every((s) => s.status === "running");
  }
}

export const serviceManager = new ServiceManager();

// ============================================================
// HEARTBEAT
// ============================================================
export class Heartbeat {
  private heartbeats: Map<string, Date> = new Map();

  beat(serviceId: string): void {
    this.heartbeats.set(serviceId, new Date());
  }

  isAlive(serviceId: string, thresholdMs: number = 60000): boolean {
    const lastBeat = this.heartbeats.get(serviceId);
    if (!lastBeat) return false;
    return Date.now() - lastBeat.getTime() < thresholdMs;
  }

  getLastBeat(serviceId: string): Date | undefined {
    return this.heartbeats.get(serviceId);
  }

  getAll(): Array<{ serviceId: string; lastBeat: Date; isAlive: boolean }> {
    const thresholdMs = 60000;
    return Array.from(this.heartbeats.entries()).map(([serviceId, lastBeat]) => ({
      serviceId,
      lastBeat,
      isAlive: Date.now() - lastBeat.getTime() < thresholdMs,
    }));
  }
}

export const heartbeat = new Heartbeat();

// ============================================================
// HEALTH CHECK
// ============================================================
export class HealthCheck {
  private checks: Map<string, () => Promise<boolean>> = new Map();

  register(name: string, checkFn: () => Promise<boolean>): void {
    this.checks.set(name, checkFn);
  }

  async runCheck(name: string): Promise<{ name: string; healthy: boolean }> {
    const checkFn = this.checks.get(name);
    if (!checkFn) return { name, healthy: false };
    try {
      const healthy = await checkFn();
      return { name, healthy };
    } catch {
      return { name, healthy: false };
    }
  }

  async runAll(): Promise<Array<{ name: string; healthy: boolean }>> {
    const results: Array<{ name: string; healthy: boolean }> = [];
    for (const [name, checkFn] of this.checks) {
      try {
        results.push({ name, healthy: await checkFn() });
      } catch {
        results.push({ name, healthy: false });
      }
    }
    return results;
  }

  async isHealthy(): Promise<boolean> {
    const results = await this.runAll();
    return results.every((r) => r.healthy);
  }
}

export const healthCheck = new HealthCheck();

// ============================================================
// RESOURCE MONITOR
// ============================================================
export class ResourceMonitor {
  async recordCPUUsage(percent: number): Promise<void> {
    const db = getDb();
    await db.insert(systemMetrics).values({
      metricType: "cpu",
      metricName: "cpu_usage_percent",
      value: String(percent),
      unit: "percent",
    });
  }

  async recordMemoryUsage(usedMB: number, totalMB: number): Promise<void> {
    const db = getDb();
    await db.insert(systemMetrics).values({
      metricType: "memory",
      metricName: "memory_usage_mb",
      value: String(usedMB),
      unit: "MB",
      dimensions: { totalMB },
    });
  }

  async getRecentMetrics(metricType: string, minutes = 60) {
    const db = getDb();
    const since = new Date(Date.now() - minutes * 60 * 1000);
    return db.select().from(systemMetrics)
      .where(and(eq(systemMetrics.metricType, metricType as "cpu"), gte(systemMetrics.sampledAt, since)))
      .orderBy(desc(systemMetrics.sampledAt))
      .limit(100);
  }
}

export const resourceMonitor = new ResourceMonitor();

// ============================================================
// RETRY MANAGER
// ============================================================
export class RetryManager {
  private retryDelays = [1000, 2000, 4000, 8000, 16000, 30000, 60000];

  getDelay(attempt: number): number {
    return this.retryDelays[Math.min(attempt, this.retryDelays.length - 1)];
  }

  async withRetry<T>(
    fn: () => Promise<T>,
    maxRetries: number = 3,
    onRetry?: (attempt: number, error: Error) => void
  ): Promise<T> {
    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        if (attempt < maxRetries) {
          if (onRetry) onRetry(attempt + 1, lastError);
          await this.delay(this.getDelay(attempt));
        }
      }
    }

    throw lastError;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

export const retryManager = new RetryManager();

// ============================================================
// SERVICE RECOVERY
// ============================================================
export class ServiceRecovery {
  async recoverService(serviceName: string): Promise<boolean> {
    serviceManager.stopService(serviceName);
    const started = serviceManager.startService(serviceName);
    if (started) {
      heartbeat.beat(serviceName);
    }
    return started;
  }

  async recoverAllServices(): Promise<Array<{ name: string; success: boolean }>> {
    const results: Array<{ name: string; success: boolean }> = [];
    for (const service of serviceManager.getAllStatuses()) {
      if (service.status === "error" || service.status === "stopped") {
        const success = await this.recoverService(service.name);
        results.push({ name: service.name, success });
      }
    }
    return results;
  }
}

export const serviceRecovery = new ServiceRecovery();
