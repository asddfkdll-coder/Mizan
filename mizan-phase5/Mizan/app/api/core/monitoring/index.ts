// ============================================================
// Module 11: Monitoring
// ============================================================
// Running Agents, Running Tasks, Execution Status, Queue Monitoring,
// Performance Monitoring, Health Dashboard, System Statistics,
// Agent Statistics, Workflow Statistics

import { getDb } from "../../queries/connection";
import { agents, tasks, workflowInstances, systemMetrics, backgroundJobs, schedules, notifications, approvalRequests, eventLog } from "../../../db/schema";
import { eq, and, desc, sql, gte, count } from "drizzle-orm";

// ============================================================
// SYSTEM MONITOR
// ============================================================
export class SystemMonitor {
  async getSystemStats(): Promise<{
    agents: { total: number; running: number; idle: number; paused: number; error: number };
    tasks: { total: number; pending: number; running: number; completed: number; failed: number; cancelled: number };
    workflows: { total: number; running: number; completed: number; failed: number };
    queues: { totalPending: number; totalRunning: number };
    notifications: { total: number; unread: number };
    approvals: { totalPending: number; totalApproved: number; totalRejected: number };
    events: { totalLast24h: number; errorsLast24h: number };
    schedules: { active: number; dueSoon: number };
  }> {
    const db = getDb();
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const allAgents = await db.select().from(agents);
    const allTasks = await db.select().from(tasks);
    const allWorkflows = await db.select().from(workflowInstances);
    const queuePending = await db.select({ count: sql<number>`count(*)` }).from(backgroundJobs).where(eq(backgroundJobs.status, "queued"));
    const queueRunning = await db.select({ count: sql<number>`count(*)` }).from(backgroundJobs).where(eq(backgroundJobs.status, "running"));
    const allNotifications = await db.select().from(notifications);
    const allApprovals = await db.select().from(approvalRequests);
    const events24h = await db.select().from(eventLog).where(gte(eventLog.createdAt, yesterday));
    const activeSchedules = await db.select().from(schedules).where(eq(schedules.isActive, true));

    const soon = new Date(now.getTime() + 60 * 60 * 1000);
    const dueSoon = activeSchedules.filter((s) => s.nextExecutionAt && s.nextExecutionAt <= soon);

    return {
      agents: {
        total: allAgents.length,
        running: allAgents.filter((a) => a.status === "running").length,
        idle: allAgents.filter((a) => a.status === "idle").length,
        paused: allAgents.filter((a) => a.status === "paused").length,
        error: allAgents.filter((a) => a.status === "error").length,
      },
      tasks: {
        total: allTasks.length,
        pending: allTasks.filter((t) => t.status === "pending").length,
        running: allTasks.filter((t) => t.status === "running").length,
        completed: allTasks.filter((t) => t.status === "completed").length,
        failed: allTasks.filter((t) => t.status === "failed").length,
        cancelled: allTasks.filter((t) => t.status === "cancelled").length,
      },
      workflows: {
        total: allWorkflows.length,
        running: allWorkflows.filter((w) => w.status === "running").length,
        completed: allWorkflows.filter((w) => w.status === "completed").length,
        failed: allWorkflows.filter((w) => w.status === "failed").length,
      },
      queues: {
        totalPending: queuePending[0]?.count || 0,
        totalRunning: queueRunning[0]?.count || 0,
      },
      notifications: {
        total: allNotifications.length,
        unread: allNotifications.filter((n) => ["pending", "sent", "delivered"].includes(n.status)).length,
      },
      approvals: {
        totalPending: allApprovals.filter((a) => a.status === "pending").length,
        totalApproved: allApprovals.filter((a) => a.status === "approved").length,
        totalRejected: allApprovals.filter((a) => a.status === "rejected").length,
      },
      events: {
        totalLast24h: events24h.length,
        errorsLast24h: events24h.filter((e) => e.severity === "error" || e.severity === "critical").length,
      },
      schedules: {
        active: activeSchedules.length,
        dueSoon: dueSoon.length,
      },
    };
  }

  async getHealthStatus(): Promise<{
    healthy: boolean;
    services: Array<{ name: string; status: "healthy" | "degraded" | "unhealthy"; message?: string }>;
  }> {
    const db = getDb();
    const services: Array<{ name: string; status: "healthy" | "degraded" | "unhealthy"; message?: string }> = [];

    // Check database connectivity
    try {
      await db.select({ count: sql<number>`count(*)` }).from(agents);
      services.push({ name: "database", status: "healthy" });
    } catch {
      services.push({ name: "database", status: "unhealthy", message: "Database connection failed" });
    }

    // Check agents
    const erroredAgents = await db.select().from(agents).where(eq(agents.status, "error"));
    if (erroredAgents.length === 0) {
      services.push({ name: "agents", status: "healthy" });
    } else {
      services.push({ name: "agents", status: "degraded", message: `${erroredAgents.length} agents in error state` });
    }

    // Check running workflows
    const runningWf = await db.select().from(workflowInstances).where(eq(workflowInstances.status, "running"));
    services.push({ name: "workflows", status: runningWf.length < 100 ? "healthy" : "degraded", message: `${runningWf.length} workflows running` });

    // Check queue
    const queueDepth = await db.select({ count: sql<number>`count(*)` }).from(backgroundJobs).where(eq(backgroundJobs.status, "queued"));
    const qd = queueDepth[0]?.count || 0;
    services.push({ name: "queue", status: qd < 1000 ? "healthy" : qd < 5000 ? "degraded" : "unhealthy", message: `${qd} queued jobs` });

    const healthy = services.every((s) => s.status === "healthy");

    return { healthy, services };
  }

  async getRunningAgents(): Promise<Array<typeof agents.$inferSelect>> {
    const db = getDb();
    return db.select().from(agents).where(eq(agents.status, "running"));
  }

  async getRunningTasks(): Promise<Array<typeof tasks.$inferSelect>> {
    const db = getDb();
    return db.select().from(tasks).where(eq(tasks.status, "running"));
  }

  async getRecentMetrics(metricType: string, minutes = 60) {
    const db = getDb();
    const since = new Date(Date.now() - minutes * 60 * 1000);
    return db.select().from(systemMetrics)
      .where(and(eq(systemMetrics.metricType, metricType as "cpu"), gte(systemMetrics.sampledAt, since)))
      .orderBy(desc(systemMetrics.sampledAt))
      .limit(100);
  }

  async getQueueStatus(): Promise<{ queued: number; running: number; failed: number; completed: number }> {
    const db = getDb();
    const [queued, running, failed, completed] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(backgroundJobs).where(eq(backgroundJobs.status, "queued")),
      db.select({ count: sql<number>`count(*)` }).from(backgroundJobs).where(eq(backgroundJobs.status, "running")),
      db.select({ count: sql<number>`count(*)` }).from(backgroundJobs).where(eq(backgroundJobs.status, "failed")),
      db.select({ count: sql<number>`count(*)` }).from(backgroundJobs).where(eq(backgroundJobs.status, "completed")),
    ]);

    return {
      queued: queued[0]?.count || 0,
      running: running[0]?.count || 0,
      failed: failed[0]?.count || 0,
      completed: completed[0]?.count || 0,
    };
  }
}

export const systemMonitor = new SystemMonitor();

// ============================================================
// PERFORMANCE MONITOR
// ============================================================
export class PerformanceMonitor {
  private timers: Map<string, { start: number; label: string }> = new Map();

  startTimer(label: string): string {
    const id = `timer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    this.timers.set(id, { start: performance.now(), label });
    return id;
  }

  endTimer(timerId: string): { label: string; durationMs: number } | null {
    const timer = this.timers.get(timerId);
    if (!timer) return null;

    const durationMs = performance.now() - timer.start;
    this.timers.delete(timerId);

    return { label: timer.label, durationMs: Math.round(durationMs * 100) / 100 };
  }

  async recordTiming(label: string, durationMs: number, dimensions?: Record<string, unknown>): Promise<void> {
    const db = getDb();
    await db.insert(systemMetrics).values({
      metricType: "response_time",
      metricName: label,
      value: String(durationMs),
      unit: "ms",
      dimensions: dimensions || {},
    });
  }

  async getAverageResponseTime(label: string, hours = 24): Promise<number> {
    const db = getDb();
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);
    const result = await db.select({ avg: sql<number>`AVG(${systemMetrics.value})` })
      .from(systemMetrics)
      .where(
        and(
          eq(systemMetrics.metricName, label),
          gte(systemMetrics.sampledAt, since)
        )
      );
    return Math.round((result[0]?.avg || 0) * 100) / 100;
  }
}

export const performanceMonitor = new PerformanceMonitor();

// ============================================================
// AGENT STATISTICS
// ============================================================
export class AgentStatistics {
  async getStats(): Promise<{
    totalAgents: number;
    statusBreakdown: Record<string, number>;
    typeBreakdown: Record<string, number>;
    topAgents: Array<{ name: string; tasksExecuted: number; tasksFailed: number }>;
    recentActivity: Array<{ hour: string; count: number }>;
  }> {
    const db = getDb();
    const allAgents = await db.select().from(agents);

    const statusBreakdown: Record<string, number> = {};
    const typeBreakdown: Record<string, number> = {};
    for (const agent of allAgents) {
      statusBreakdown[agent.status] = (statusBreakdown[agent.status] || 0) + 1;
      typeBreakdown[agent.agentType] = (typeBreakdown[agent.agentType] || 0) + 1;
    }

    const topAgents = allAgents
      .sort((a, b) => Number(b.totalTasksExecuted) - Number(a.totalTasksExecuted))
      .slice(0, 5)
      .map((a) => ({ name: a.name, tasksExecuted: Number(a.totalTasksExecuted), tasksFailed: Number(a.totalTasksFailed) }));

    return {
      totalAgents: allAgents.length,
      statusBreakdown,
      typeBreakdown,
      topAgents,
      recentActivity: [],
    };
  }
}

export const agentStatistics = new AgentStatistics();

// ============================================================
// WORKFLOW STATISTICS
// ============================================================
export class WorkflowStatistics {
  async getStats(): Promise<{
    totalInstances: number;
    statusBreakdown: Record<string, number>;
    avgDuration: number;
    successRate: number;
    topWorkflows: Array<{ workflowId: number; count: number }>;
  }> {
    const db = getDb();
    const allInstances = await db.select().from(workflowInstances);

    const statusBreakdown: Record<string, number> = {};
    for (const inst of allInstances) {
      statusBreakdown[inst.status] = (statusBreakdown[inst.status] || 0) + 1;
    }

    const completed = allInstances.filter((i) => i.status === "completed" && i.durationMs);
    const avgDuration = completed.length > 0
      ? completed.reduce((sum, i) => sum + Number(i.durationMs), 0) / completed.length
      : 0;

    const successRate = allInstances.length > 0
      ? (allInstances.filter((i) => i.status === "completed").length / allInstances.length) * 100
      : 0;

    // Count by workflow
    const workflowCounts: Record<number, number> = {};
    for (const inst of allInstances) {
      workflowCounts[inst.workflowId] = (workflowCounts[inst.workflowId] || 0) + 1;
    }

    const topWorkflows = Object.entries(workflowCounts)
      .map(([workflowId, count]) => ({ workflowId: Number(workflowId), count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      totalInstances: allInstances.length,
      statusBreakdown,
      avgDuration: Math.round(avgDuration),
      successRate: Math.round(successRate * 100) / 100,
      topWorkflows,
    };
  }
}

export const workflowStatistics = new WorkflowStatistics();

// ============================================================
// HEALTH DASHBOARD DATA
// ============================================================
export class HealthDashboard {
  async getDashboardData(): Promise<{
    summary: { healthy: boolean; serviceCount: number; issues: number };
    services: Array<{ name: string; status: string; message?: string }>;
    stats: {
      agents: Record<string, number>;
      tasks: Record<string, number>;
      workflows: Record<string, number>;
      queues: { queued: number; running: number };
    };
    recentAlerts: Array<{ title: string; severity: string; time: Date }>;
  }> {
    const [health, sysStats] = await Promise.all([
      systemMonitor.getHealthStatus(),
      systemMonitor.getSystemStats(),
    ]);

    return {
      summary: {
        healthy: health.healthy,
        serviceCount: health.services.length,
        issues: health.services.filter((s) => s.status !== "healthy").length,
      },
      services: health.services,
      stats: {
        agents: sysStats.agents,
        tasks: {
          pending: sysStats.tasks.pending,
          running: sysStats.tasks.running,
          completed: sysStats.tasks.completed,
          failed: sysStats.tasks.failed,
        },
        workflows: {
          running: sysStats.workflows.running,
          completed: sysStats.workflows.completed,
          failed: sysStats.workflows.failed,
        },
        queues: sysStats.queues,
      },
      recentAlerts: [],
    };
  }
}

export const healthDashboard = new HealthDashboard();
