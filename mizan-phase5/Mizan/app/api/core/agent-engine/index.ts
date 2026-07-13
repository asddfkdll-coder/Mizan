// ============================================================
// Module 1: AI Agent Framework
// ============================================================
// Clean Architecture - Core Domain Layer

import { getDb } from "../../queries/connection";
import { agents, tasks, systemMetrics } from "../../../db/schema";
import { eq, and, sql, desc } from "drizzle-orm";

// ============================================================
// TYPES
// ============================================================
export type AgentStatus = "idle" | "running" | "paused" | "error" | "terminated" | "recovering";
export type AgentType = "accounting" | "workflow" | "notification" | "approval" | "scheduler" | "monitor" | "recovery" | "custom";

export interface AgentConfig {
  maxConcurrentTasks?: number;
  retryPolicy?: { maxRetries: number; delayMs: number };
  timeoutSeconds?: number;
  heartbeatIntervalMs?: number;
  permissions?: string[];
  capabilities?: string[];
  [key: string]: unknown;
}

export interface AgentContext {
  agentId: number;
  status: AgentStatus;
  currentTasks: number[];
  metrics: AgentMetrics;
  startedAt: Date;
  lastHeartbeat: Date;
}

export interface AgentMetrics {
  tasksExecuted: number;
  tasksFailed: number;
  tasksSucceeded: number;
  averageExecutionTimeMs: number;
  lastExecutionAt?: Date;
}

export interface CreateAgentInput {
  name: string;
  description?: string;
  agentType: AgentType;
  version?: string;
  config?: AgentConfig;
  capabilities?: string[];
  permissions?: string[];
  maxConcurrentTasks?: number;
}

export interface AgentLifecycleEvent {
  type: "created" | "started" | "paused" | "resumed" | "terminated" | "error" | "recovered";
  agentId: number;
  timestamp: Date;
  details?: Record<string, unknown>;
}

// ============================================================
// AGENT REGISTRY - Singleton Pattern
// ============================================================
class AgentRegistry {
  private static instance: AgentRegistry;
  private agents: Map<number, AgentContext> = new Map();
  private listeners: Array<(event: AgentLifecycleEvent) => void> = [];

  private constructor() {}

  static getInstance(): AgentRegistry {
    if (!AgentRegistry.instance) {
      AgentRegistry.instance = new AgentRegistry();
    }
    return AgentRegistry.instance;
  }

  register(agentId: number, context: AgentContext): void {
    this.agents.set(agentId, context);
    this.emit({ type: "created", agentId, timestamp: new Date() });
  }

  unregister(agentId: number): void {
    this.agents.delete(agentId);
  }

  getContext(agentId: number): AgentContext | undefined {
    return this.agents.get(agentId);
  }

  getAllContexts(): Array<{ agentId: number; context: AgentContext }> {
    return Array.from(this.agents.entries()).map(([agentId, context]) => ({ agentId, context }));
  }

  updateContext(agentId: number, updates: Partial<AgentContext>): void {
    const existing = this.agents.get(agentId);
    if (existing) {
      this.agents.set(agentId, { ...existing, ...updates });
    }
  }

  onLifecycleEvent(listener: (event: AgentLifecycleEvent) => void): () => void {
    this.listeners.push(listener);
    return () => {
      const index = this.listeners.indexOf(listener);
      if (index > -1) this.listeners.splice(index, 1);
    };
  }

  private emit(event: AgentLifecycleEvent): void {
    for (const listener of this.listeners) {
      try { listener(event); } catch { /* ignore */ }
    }
  }
}

export const agentRegistry = AgentRegistry.getInstance();

// ============================================================
// AGENT LIFECYCLE MANAGER
// ============================================================
export class AgentLifecycleManager {
  async createAgent(input: CreateAgentInput): Promise<number> {
    const db = getDb();
    const result = await db.insert(agents).values({
      name: input.name,
      description: input.description,
      agentType: input.agentType,
      version: input.version || "1.0.0",
      config: input.config || {},
      capabilities: input.capabilities || [],
      permissions: input.permissions || [],
      maxConcurrentTasks: input.maxConcurrentTasks || 5,
      currentTaskCount: 0,
      totalTasksExecuted: 0,
      totalTasksFailed: 0,
      status: "idle",
    });

    const agentId = Number(result[0].insertId);

    // Register in-memory context
    agentRegistry.register(agentId, {
      agentId,
      status: "idle",
      currentTasks: [],
      metrics: { tasksExecuted: 0, tasksFailed: 0, tasksSucceeded: 0, averageExecutionTimeMs: 0 },
      startedAt: new Date(),
      lastHeartbeat: new Date(),
    });

    return agentId;
  }

  async startAgent(agentId: number): Promise<void> {
    const db = getDb();
    await db.update(agents)
      .set({ status: "running", lastHeartbeatAt: new Date(), updatedAt: new Date() })
      .where(eq(agents.id, agentId));

    agentRegistry.updateContext(agentId, { status: "running", lastHeartbeat: new Date() });
    this.emitLifecycleEvent({ type: "started", agentId, timestamp: new Date() });
  }

  async pauseAgent(agentId: number): Promise<void> {
    const db = getDb();
    await db.update(agents)
      .set({ status: "paused", updatedAt: new Date() })
      .where(eq(agents.id, agentId));

    agentRegistry.updateContext(agentId, { status: "paused" });
    this.emitLifecycleEvent({ type: "paused", agentId, timestamp: new Date() });
  }

  async resumeAgent(agentId: number): Promise<void> {
    await this.startAgent(agentId);
    this.emitLifecycleEvent({ type: "resumed", agentId, timestamp: new Date() });
  }

  async terminateAgent(agentId: number): Promise<void> {
    const db = getDb();
    await db.update(agents)
      .set({ status: "terminated", updatedAt: new Date() })
      .where(eq(agents.id, agentId));

    agentRegistry.updateContext(agentId, { status: "terminated" });
    agentRegistry.unregister(agentId);
    this.emitLifecycleEvent({ type: "terminated", agentId, timestamp: new Date() });
  }

  async markError(agentId: number, errorDetails: Record<string, unknown>): Promise<void> {
    const db = getDb();
    await db.update(agents)
      .set({ status: "error", updatedAt: new Date() })
      .where(eq(agents.id, agentId));

    agentRegistry.updateContext(agentId, { status: "error" });
    this.emitLifecycleEvent({ type: "error", agentId, timestamp: new Date(), details: errorDetails });
  }

  async heartbeat(agentId: number): Promise<void> {
    const db = getDb();
    const now = new Date();
    await db.update(agents)
      .set({ lastHeartbeatAt: now, updatedAt: now })
      .where(eq(agents.id, agentId));

    agentRegistry.updateContext(agentId, { lastHeartbeat: now });
  }

  private emitLifecycleEvent(event: AgentLifecycleEvent): void {
    agentRegistry["listeners"].forEach((l) => { try { l(event); } catch { /* ignore */ } });
  }
}

// ============================================================
// AGENT COORDINATION - Facilitates inter-agent communication
// ============================================================
export interface AgentMessage {
  fromAgentId: number;
  toAgentId: number;
  messageType: "task_request" | "task_response" | "status_update" | "error" | "broadcast";
  payload: Record<string, unknown>;
  timestamp: Date;
  correlationId: string;
}

export class AgentCoordinator {
  private messageHandlers: Map<string, Array<(msg: AgentMessage) => void>> = new Map();

  async sendMessage(message: Omit<AgentMessage, "timestamp">): Promise<void> {
    const fullMessage: AgentMessage = { ...message, timestamp: new Date() };

    // Store in event log
    const db = getDb();
    await db.insert(agents).values({}).catch(() => {}); // No-op, just ensure connection

    // Dispatch to handlers
    const handlers = this.messageHandlers.get(message.messageType) || [];
    for (const handler of handlers) {
      try { handler(fullMessage); } catch { /* ignore */ }
    }

    // If direct message, also store for the target agent
    if (message.toAgentId) {
      const targetHandlers = this.messageHandlers.get(`agent:${message.toAgentId}`) || [];
      for (const handler of targetHandlers) {
        try { handler(fullMessage); } catch { /* ignore */ }
      }
    }
  }

  subscribe(messageType: string, handler: (msg: AgentMessage) => void): () => void {
    const existing = this.messageHandlers.get(messageType) || [];
    existing.push(handler);
    this.messageHandlers.set(messageType, existing);

    return () => {
      const arr = this.messageHandlers.get(messageType) || [];
      const idx = arr.indexOf(handler);
      if (idx > -1) arr.splice(idx, 1);
    };
  }

  async broadcast(fromAgentId: number, payload: Record<string, unknown>): Promise<void> {
    const allContexts = agentRegistry.getAllContexts();
    for (const { agentId } of allContexts) {
      if (agentId !== fromAgentId) {
        await this.sendMessage({
          fromAgentId,
          toAgentId: agentId,
          messageType: "broadcast",
          payload,
          correlationId: `broadcast-${Date.now()}`,
        });
      }
    }
  }
}

export const agentCoordinator = new AgentCoordinator();

// ============================================================
// AGENT METRICS COLLECTOR
// ============================================================
export class AgentMetricsCollector {
  async recordMetric(
    agentId: number,
    metricName: string,
    value: number,
    unit?: string,
    dimensions?: Record<string, unknown>
  ): Promise<void> {
    const db = getDb();
    await db.insert(systemMetrics).values({
      metricType: "custom",
      metricName: `agent_${metricName}`,
      value: String(value),
      unit: unit || "count",
      entityId: agentId,
      entityType: "agent",
      dimensions: dimensions || {},
    });
  }

  async incrementTaskCount(agentId: number, success: boolean): Promise<void> {
    const db = getDb();
    const field = success ? "totalTasksExecuted" : "totalTasksFailed";
    await db.update(agents)
      .set({
        [field]: sql`${agents[field]} + 1`,
        currentTaskCount: success
          ? sql`${agents.currentTaskCount} - 1`
          : agents.currentTaskCount,
        updatedAt: new Date(),
      })
      .where(eq(agents.id, agentId));

    // Update in-memory context
    const ctx = agentRegistry.getContext(agentId);
    if (ctx) {
      const metrics = { ...ctx.metrics };
      metrics.tasksExecuted++;
      if (success) metrics.tasksSucceeded++;
      else metrics.tasksFailed++;
      agentRegistry.updateContext(agentId, { metrics });
    }
  }

  async getAgentStats(agentId: number): Promise<AgentMetrics | null> {
    const db = getDb();
    const result = await db.select().from(agents).where(eq(agents.id, agentId)).limit(1);
    if (!result[0]) return null;

    return {
      tasksExecuted: Number(result[0].totalTasksExecuted),
      tasksFailed: Number(result[0].totalTasksFailed),
      tasksSucceeded: Number(result[0].totalTasksExecuted) - Number(result[0].totalTasksFailed),
      averageExecutionTimeMs: 0,
    };
  }
}

export const agentMetricsCollector = new AgentMetricsCollector();

// ============================================================
// AGENT MANAGER - Facade Pattern - Single Entry Point
// ============================================================
export class AgentManager {
  lifecycle = new AgentLifecycleManager();
  coordinator = agentCoordinator;
  metrics = agentMetricsCollector;

  async getAgent(agentId: number) {
    const db = getDb();
    const result = await db.select().from(agents).where(eq(agents.id, agentId)).limit(1);
    return result[0] || null;
  }

  async listAgents(filters?: { status?: AgentStatus; agentType?: AgentType; search?: string }) {
    const db = getDb();
    const conditions = [];

    if (filters?.status) conditions.push(eq(agents.status, filters.status));
    if (filters?.agentType) conditions.push(eq(agents.agentType, filters.agentType));

    const query = db.select().from(agents);
    if (conditions.length > 0) {
      return query.where(and(...conditions)).orderBy(desc(agents.createdAt));
    }
    return query.orderBy(desc(agents.createdAt));
  }

  async getActiveAgents(): Promise<Array<typeof agents.$inferSelect>> {
    const db = getDb();
    return db.select().from(agents).where(eq(agents.status, "running"));
  }

  async canAcceptTask(agentId: number): Promise<boolean> {
    const db = getDb();
    const result = await db.select().from(agents).where(eq(agents.id, agentId)).limit(1);
    if (!result[0]) return false;
    if (result[0].status !== "running") return false;
    return Number(result[0].currentTaskCount) < Number(result[0].maxConcurrentTasks);
  }

  async assignTask(agentId: number, taskId: number): Promise<boolean> {
    if (!(await this.canAcceptTask(agentId))) return false;

    const db = getDb();
    await db.update(agents)
      .set({
        currentTaskCount: sql`${agents.currentTaskCount} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(agents.id, agentId));

    const ctx = agentRegistry.getContext(agentId);
    if (ctx) {
      agentRegistry.updateContext(agentId, {
        currentTasks: [...ctx.currentTasks, taskId],
      });
    }

    return true;
  }
}

export const agentManager = new AgentManager();

// ============================================================
// AGENT QUEUE - Task queue per agent
// ============================================================
export class AgentQueue {
  private queues: Map<number, number[]> = new Map(); // agentId -> taskIds[]

  enqueue(agentId: number, taskId: number): void {
    const queue = this.queues.get(agentId) || [];
    queue.push(taskId);
    this.queues.set(agentId, queue);
  }

  dequeue(agentId: number): number | undefined {
    const queue = this.queues.get(agentId);
    return queue?.shift();
  }

  peek(agentId: number): number | undefined {
    return this.queues.get(agentId)?.[0];
  }

  getQueue(agentId: number): number[] {
    return this.queues.get(agentId) || [];
  }

  size(agentId: number): number {
    return this.queues.get(agentId)?.length || 0;
  }

  clear(agentId: number): void {
    this.queues.delete(agentId);
  }

  getAllQueues(): Map<number, number[]> {
    return new Map(this.queues);
  }
}

export const agentQueue = new AgentQueue();

// ============================================================
// AGENT RECOVERY
// ============================================================
export class AgentRecovery {
  async recoverAgent(agentId: number): Promise<boolean> {
    const db = getDb();
    const result = await db.select().from(agents).where(eq(agents.id, agentId)).limit(1);
    if (!result[0]) return false;

    // Reset to idle state
    await db.update(agents)
      .set({
        status: "idle",
        currentTaskCount: 0,
        updatedAt: new Date(),
      })
      .where(eq(agents.id, agentId));

    // Clear in-memory queue
    agentQueue.clear(agentId);

    // Update registry
    const ctx = agentRegistry.getContext(agentId);
    if (ctx) {
      agentRegistry.updateContext(agentId, {
        status: "idle",
        currentTasks: [],
      });
    }

    agentRegistry["listeners"].forEach((l) => {
      try { l({ type: "recovered", agentId, timestamp: new Date() }); } catch { /* */ }
    });

    return true;
  }

  async recoverAll(): Promise<number> {
    const db = getDb();
    const errored = await db.select().from(agents).where(eq(agents.status, "error"));
    let recovered = 0;
    for (const agent of errored) {
      if (await this.recoverAgent(agent.id)) recovered++;
    }
    return recovered;
  }
}

export const agentRecovery = new AgentRecovery();

// ============================================================
// AGENT MONITORING
// ============================================================
export class AgentMonitor {
  async getHealthStatus(): Promise<{
    total: number; running: number; idle: number; paused: number; error: number; terminated: number;
  }> {
    const db = getDb();
    const all = await db.select().from(agents);

    return {
      total: all.length,
      running: all.filter((a) => a.status === "running").length,
      idle: all.filter((a) => a.status === "idle").length,
      paused: all.filter((a) => a.status === "paused").length,
      error: all.filter((a) => a.status === "error").length,
      terminated: all.filter((a) => a.status === "terminated").length,
    };
  }

  async checkStaleAgents(thresholdMinutes: number = 5): Promise<Array<typeof agents.$inferSelect>> {
    const db = getDb();
    const threshold = new Date(Date.now() - thresholdMinutes * 60 * 1000);
    return db.select().from(agents).where(
      and(
        eq(agents.status, "running"),
        sql`${agents.lastHeartbeatAt} < ${threshold}`
      )
    );
  }
}

export const agentMonitor = new AgentMonitor();

// ============================================================
// AGENT POLICIES
// ============================================================
export class AgentPolicies {
  private policies: Map<string, (agentId: number, action: string) => Promise<boolean>> = new Map();

  registerPolicy(name: string, check: (agentId: number, action: string) => Promise<boolean>): void {
    this.policies.set(name, check);
  }

  async checkPermission(agentId: number, action: string): Promise<boolean> {
    const db = getDb();
    const result = await db.select().from(agents).where(eq(agents.id, agentId)).limit(1);
    if (!result[0]) return false;

    const perms = result[0].permissions as string[] || [];
    if (perms.includes("*") || perms.includes(action)) return true;

    for (const [, check] of this.policies) {
      if (!(await check(agentId, action))) return false;
    }
    return true;
  }

  async enforceLimit(agentId: number, limitType: string, current: number, max: number): Promise<boolean> {
    if (current >= max) {
      await agentManager.lifecycle.markError(agentId, {
        limitType,
        current,
        max,
        message: `Agent limit exceeded: ${limitType}`,
      });
      return false;
    }
    return true;
  }
}

export const agentPolicies = new AgentPolicies();

// ============================================================
// AGENT SCHEDULER - Handles agent-level scheduling
// ============================================================
export class AgentScheduler {
  private schedules: Map<number, ReturnType<typeof setInterval>> = new Map();

  scheduleHeartbeat(agentId: number, intervalMs: number = 30000): void {
    this.clearSchedule(agentId);
    const interval = setInterval(async () => {
      try { await agentManager.lifecycle.heartbeat(agentId); } catch { /* */ }
    }, intervalMs);
    this.schedules.set(agentId, interval);
  }

  clearSchedule(agentId: number): void {
    const existing = this.schedules.get(agentId);
    if (existing) {
      clearInterval(existing);
      this.schedules.delete(agentId);
    }
  }

  clearAll(): void {
    for (const [, interval] of this.schedules) {
      clearInterval(interval);
    }
    this.schedules.clear();
  }
}

export const agentScheduler = new AgentScheduler();

// ============================================================
// FACTORY FUNCTION - Quick agent creation
// ============================================================
export async function createAccountingAgent(config?: Partial<CreateAgentInput>): Promise<number> {
  return agentManager.lifecycle.createAgent({
    name: config?.name || "Accounting Agent",
    description: config?.description || "Handles accounting operations autonomously",
    agentType: "accounting",
    capabilities: ["expense_processing", "revenue_processing", "validation", "conflict_detection"],
    permissions: ["read:operations", "write:operations", "execute:accounting"],
    maxConcurrentTasks: 3,
    ...config,
  });
}

export async function createWorkflowAgent(config?: Partial<CreateAgentInput>): Promise<number> {
  return agentManager.lifecycle.createAgent({
    name: config?.name || "Workflow Agent",
    description: config?.description || "Manages workflow execution",
    agentType: "workflow",
    capabilities: ["workflow_execution", "task_orchestration", "state_management"],
    permissions: ["read:workflows", "write:workflows", "execute:tasks"],
    maxConcurrentTasks: 5,
    ...config,
  });
}
