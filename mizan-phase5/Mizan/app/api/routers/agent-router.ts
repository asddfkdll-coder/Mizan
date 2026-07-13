// ============================================================
// Phase 5: Agent Router
// ============================================================

import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { agentManager, agentCoordinator, agentMetricsCollector, agentRecovery, agentMonitor, agentScheduler, agentPolicies, agentQueue, createAccountingAgent, createWorkflowAgent } from "../core/agent-engine";
import { getDb } from "../queries/connection";
import { agents } from "../../db/schema";
import { eq, desc, sql } from "drizzle-orm";

export const agentRouter = createRouter({
  // Create a new agent
  create: publicQuery
    .input(z.object({
      name: z.string().min(1).max(255),
      description: z.string().optional(),
      agentType: z.enum(["accounting", "workflow", "notification", "approval", "scheduler", "monitor", "recovery", "custom"]),
      version: z.string().optional(),
      config: z.record(z.unknown()).optional(),
      capabilities: z.array(z.string()).optional(),
      permissions: z.array(z.string()).optional(),
      maxConcurrentTasks: z.number().int().min(1).max(50).optional(),
    }))
    .mutation(async ({ input }) => {
      const agentId = await agentManager.lifecycle.createAgent(input);
      return agentManager.getAgent(agentId);
    }),

  // Create preset agents
  createAccountingAgent: publicQuery
    .input(z.object({ name: z.string().optional(), description: z.string().optional() }).optional())
    .mutation(async ({ input }) => {
      const agentId = await createAccountingAgent(input || {});
      return agentManager.getAgent(agentId);
    }),

  createWorkflowAgent: publicQuery
    .input(z.object({ name: z.string().optional(), description: z.string().optional() }).optional())
    .mutation(async ({ input }) => {
      const agentId = await createWorkflowAgent(input || {});
      return agentManager.getAgent(agentId);
    }),

  // Get agent by ID
  getById: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => agentManager.getAgent(input.id)),

  // List agents with filters
  list: publicQuery
    .input(z.object({
      status: z.enum(["idle", "running", "paused", "error", "terminated", "recovering"]).optional(),
      agentType: z.enum(["accounting", "workflow", "notification", "approval", "scheduler", "monitor", "recovery", "custom"]).optional(),
      search: z.string().optional(),
      limit: z.number().int().min(1).max(100).default(50),
      offset: z.number().int().min(0).default(0),
    }).optional())
    .query(async ({ input }) => agentManager.listAgents(input || {})),

  // Lifecycle operations
  start: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await agentManager.lifecycle.startAgent(input.id);
      return agentManager.getAgent(input.id);
    }),

  pause: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await agentManager.lifecycle.pauseAgent(input.id);
      return agentManager.getAgent(input.id);
    }),

  resume: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await agentManager.lifecycle.resumeAgent(input.id);
      return agentManager.getAgent(input.id);
    }),

  terminate: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await agentManager.lifecycle.terminateAgent(input.id);
      return { success: true };
    }),

  heartbeat: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await agentManager.lifecycle.heartbeat(input.id);
      return { success: true };
    }),

  // Recovery
  recover: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const success = await agentRecovery.recoverAgent(input.id);
      return { success };
    }),

  recoverAll: publicQuery
    .mutation(async () => {
      const recovered = await agentRecovery.recoverAll();
      return { recovered };
    }),

  // Queue operations
  getQueue: publicQuery
    .input(z.object({ agentId: z.number().int().positive() }))
    .query(async ({ input }) => ({
      queue: agentQueue.getQueue(input.agentId),
      size: agentQueue.size(input.agentId),
    })),

  // Coordination
  sendMessage: publicQuery
    .input(z.object({
      fromAgentId: z.number().int().positive(),
      toAgentId: z.number().int().positive(),
      messageType: z.enum(["task_request", "task_response", "status_update", "error", "broadcast"]),
      payload: z.record(z.unknown()),
      correlationId: z.string(),
    }))
    .mutation(async ({ input }) => {
      await agentCoordinator.sendMessage(input);
      return { success: true };
    }),

  // Monitoring
  getHealth: publicQuery.query(async () => agentMonitor.getHealthStatus()),

  checkStaleAgents: publicQuery
    .input(z.object({ thresholdMinutes: z.number().int().default(5) }).optional())
    .query(async ({ input }) => agentMonitor.checkStaleAgents(input?.thresholdMinutes)),

  getStats: publicQuery.query(async () => {
    const db = getDb();
    const all = await db.select().from(agents);
    return {
      total: all.length,
      running: all.filter((a) => a.status === "running").length,
      idle: all.filter((a) => a.status === "idle").length,
      paused: all.filter((a) => a.status === "paused").length,
      error: all.filter((a) => a.status === "error").length,
    };
  }),

  // Policies
  checkPermission: publicQuery
    .input(z.object({ agentId: z.number().int().positive(), action: z.string() }))
    .query(async ({ input }) => ({
      allowed: await agentPolicies.checkPermission(input.agentId, input.action),
    })),
});
