// ============================================================
// Phase 5: Monitoring Router
// ============================================================

import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { systemMonitor, performanceMonitor, agentStatistics, workflowStatistics, healthDashboard } from "../core/monitoring";
import { getDb } from "../queries/connection";
import { systemMetrics, eventLog } from "../../db/schema";
import { eq, and, desc, gte } from "drizzle-orm";

export const monitoringRouter = createRouter({
  // System stats
  getSystemStats: publicQuery.query(async () => systemMonitor.getSystemStats()),

  // Health
  getHealth: publicQuery.query(async () => systemMonitor.getHealthStatus()),

  getDashboard: publicQuery.query(async () => healthDashboard.getDashboardData()),

  // Running entities
  getRunningAgents: publicQuery.query(async () => systemMonitor.getRunningAgents()),

  getRunningTasks: publicQuery.query(async () => systemMonitor.getRunningTasks()),

  // Queue
  getQueueStatus: publicQuery.query(async () => systemMonitor.getQueueStatus()),

  // Performance
  recordMetric: publicQuery
    .input(z.object({
      metricType: z.string(),
      metricName: z.string(),
      value: z.number(),
      unit: z.string().optional(),
      entityId: z.number().int().positive().optional(),
      entityType: z.string().optional(),
      dimensions: z.record(z.unknown()).optional(),
    }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await db.insert(systemMetrics).values({
        metricType: input.metricType as "cpu",
        metricName: input.metricName,
        value: String(input.value),
        unit: input.unit,
        entityId: input.entityId,
        entityType: input.entityType,
        dimensions: input.dimensions || {},
      });
      return { success: true };
    }),

  getMetrics: publicQuery
    .input(z.object({
      metricType: z.string(),
      minutes: z.number().int().default(60),
    }))
    .query(async ({ input }) => systemMonitor.getRecentMetrics(input.metricType, input.minutes)),

  // Timing
  startTimer: publicQuery
    .input(z.object({ label: z.string() }))
    .query(async ({ input }) => ({ timerId: performanceMonitor.startTimer(input.label) })),

  endTimer: publicQuery
    .input(z.object({ timerId: z.string() }))
    .query(async ({ input }) => performanceMonitor.endTimer(input.timerId)),

  recordTiming: publicQuery
    .input(z.object({ label: z.string(), durationMs: z.number(), dimensions: z.record(z.unknown()).optional() }))
    .mutation(async ({ input }) => {
      await performanceMonitor.recordTiming(input.label, input.durationMs, input.dimensions);
      return { success: true };
    }),

  // Statistics
  getAgentStats: publicQuery.query(async () => agentStatistics.getStats()),

  getWorkflowStats: publicQuery.query(async () => workflowStatistics.getStats()),

  // Event log
  getEventLog: publicQuery
    .input(z.object({
      eventType: z.enum(["internal", "workflow", "system", "plugin", "audit", "error", "agent", "task", "schedule", "notification", "approval", "rule"]).optional(),
      severity: z.enum(["debug", "info", "warning", "error", "critical"]).optional(),
      limit: z.number().int().default(50),
    }).optional())
    .query(async ({ input }) => {
      const db = getDb();
      const conditions = [];
      if (input?.eventType) conditions.push(eq(eventLog.eventType, input.eventType));
      if (input?.severity) conditions.push(eq(eventLog.severity, input.severity));

      if (conditions.length > 0) {
        return db.select().from(eventLog).where(and(...conditions)).orderBy(desc(eventLog.createdAt)).limit(input?.limit || 50);
      }
      return db.select().from(eventLog).orderBy(desc(eventLog.createdAt)).limit(input?.limit || 50);
    }),
});
