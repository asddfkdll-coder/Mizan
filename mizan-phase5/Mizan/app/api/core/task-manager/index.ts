// ============================================================
// Module 3: Task Management
// ============================================================
// Clean Architecture - Core Domain Layer
// Queue, Priorities, Dependencies, Scheduling, Retry,
// Cancellation, Timeout, Status, History, Assignment, Validation

import { getDb } from "../../queries/connection";
import { tasks, workflowInstances, agents, executionHistory } from "../../../db/schema";
import { eq, and, desc, asc, sql, gte } from "drizzle-orm";

// ============================================================
// TYPES
// ============================================================
export type TaskStatus = "pending" | "queued" | "assigned" | "running" | "paused" | "completed" | "failed" | "cancelled" | "timed_out" | "retrying";
export type TaskType = "accounting_operation" | "workflow_step" | "notification" | "approval" | "data_sync" | "report_generation" | "backup" | "cleanup" | "custom";
export type TaskPriority = "critical" | "high" | "normal" | "low";

export interface CreateTaskInput {
  title: string;
  description?: string;
  taskType: TaskType;
  priority?: TaskPriority;
  agentId?: number;
  workflowInstanceId?: number;
  parentTaskId?: number;
  dependencies?: number[];
  inputData?: Record<string, unknown>;
  scheduledAt?: Date;
  dueDate?: Date;
  timeoutSeconds?: number;
  maxRetries?: number;
  retryDelaySeconds?: number;
  tags?: string[];
  createdBy?: number;
}

export interface TaskFilter {
  status?: TaskStatus;
  priority?: TaskPriority;
  taskType?: TaskType;
  agentId?: number;
  workflowInstanceId?: number;
  assignedTo?: string;
  fromDate?: Date;
  toDate?: Date;
  search?: string;
}

// ============================================================
// TASK QUEUE - Priority-based task queue
// ============================================================
export class TaskQueue {
  private queue: Array<{ taskId: number; priority: number; enqueuedAt: Date }> = [];
  private readonly priorityMap: Record<TaskPriority, number> = {
    critical: 0,
    high: 1,
    normal: 2,
    low: 3,
  };

  enqueue(taskId: number, priority: TaskPriority = "normal"): void {
    const priorityValue = this.priorityMap[priority];
    const item = { taskId, priority: priorityValue, enqueuedAt: new Date() };

    // Insert sorted by priority (lower number = higher priority)
    const insertIndex = this.queue.findIndex((i) => i.priority > priorityValue);
    if (insertIndex === -1) {
      this.queue.push(item);
    } else {
      this.queue.splice(insertIndex, 0, item);
    }
  }

  dequeue(): number | undefined {
    return this.queue.shift()?.taskId;
  }

  peek(): number | undefined {
    return this.queue[0]?.taskId;
  }

  remove(taskId: number): boolean {
    const index = this.queue.findIndex((i) => i.taskId === taskId);
    if (index > -1) {
      this.queue.splice(index, 1);
      return true;
    }
    return false;
  }

  getQueue(): Array<{ taskId: number; priority: number; enqueuedAt: Date }> {
    return [...this.queue];
  }

  size(): number {
    return this.queue.length;
  }

  clear(): void {
    this.queue = [];
  }
}

export const taskQueue = new TaskQueue();

// ============================================================
// TASK MANAGER - Core operations
// ============================================================
export class TaskManager {
  async createTask(input: CreateTaskInput): Promise<number> {
    const db = getDb();

    const result = await db.insert(tasks).values({
      title: input.title,
      description: input.description,
      taskType: input.taskType,
      status: input.scheduledAt && input.scheduledAt > new Date() ? "pending" : "queued",
      priority: input.priority || "normal",
      agentId: input.agentId,
      workflowInstanceId: input.workflowInstanceId,
      parentTaskId: input.parentTaskId,
      dependencies: input.dependencies || [],
      inputData: input.inputData || {},
      scheduledAt: input.scheduledAt,
      dueDate: input.dueDate,
      timeoutSeconds: input.timeoutSeconds || 300,
      maxRetries: input.maxRetries || 3,
      retryDelaySeconds: input.retryDelaySeconds || 60,
      progress: "0.00",
      retryCount: 0,
      tags: input.tags || [],
      createdBy: input.createdBy,
    });

    const taskId = Number(result[0].insertId);

    // If no schedule delay, add to queue
    if (!input.scheduledAt || input.scheduledAt <= new Date()) {
      taskQueue.enqueue(taskId, input.priority || "normal");
    }

    return taskId;
  }

  async getTask(taskId: number) {
    const db = getDb();
    const result = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
    return result[0] || null;
  }

  async listTasks(filter?: TaskFilter, limit = 50, offset = 0) {
    const db = getDb();
    const conditions = [];

    if (filter?.status) conditions.push(eq(tasks.status, filter.status));
    if (filter?.priority) conditions.push(eq(tasks.priority, filter.priority));
    if (filter?.taskType) conditions.push(eq(tasks.taskType, filter.taskType));
    if (filter?.agentId) conditions.push(eq(tasks.agentId, filter.agentId));
    if (filter?.workflowInstanceId) conditions.push(eq(tasks.workflowInstanceId, filter.workflowInstanceId));
    if (filter?.fromDate) conditions.push(gte(tasks.createdAt, filter.fromDate));

    if (conditions.length > 0) {
      return db.select().from(tasks)
        .where(and(...conditions))
        .orderBy(desc(tasks.createdAt))
        .limit(limit)
        .offset(offset);
    }

    return db.select().from(tasks)
      .orderBy(desc(tasks.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async assignTask(taskId: number, agentId: number): Promise<boolean> {
    const db = getDb();

    // Verify agent exists and can accept tasks
    const agent = await db.select().from(agents).where(eq(agents.id, agentId)).limit(1);
    if (!agent[0]) return false;
    if (agent[0].status !== "running") return false;
    if (Number(agent[0].currentTaskCount) >= Number(agent[0].maxConcurrentTasks)) return false;

    await db.update(tasks)
      .set({ agentId, status: "assigned", assignedTo: `agent:${agentId}`, updatedAt: new Date() })
      .where(eq(tasks.id, taskId));

    // Update agent task count
    await db.update(agents)
      .set({ currentTaskCount: sql`${agents.currentTaskCount} + 1`, updatedAt: new Date() })
      .where(eq(agents.id, agentId));

    taskQueue.remove(taskId);

    return true;
  }

  async startTask(taskId: number): Promise<void> {
    const db = getDb();
    const now = new Date();
    await db.update(tasks)
      .set({ status: "running", startedAt: now, updatedAt: now })
      .where(eq(tasks.id, taskId));

    await db.insert(executionHistory).values({
      executionType: "task",
      entityId: taskId,
      entityType: "task",
      status: "started",
      startedAt: now,
    });
  }

  async updateProgress(taskId: number, progress: number): Promise<void> {
    const db = getDb();
    await db.update(tasks)
      .set({ progress: String(Math.min(100, Math.max(0, progress))), updatedAt: new Date() })
      .where(eq(tasks.id, taskId));
  }

  async completeTask(taskId: number, outputData?: Record<string, unknown>): Promise<void> {
    const db = getDb();
    const now = new Date();

    const task = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
    if (!task[0]) return;

    await db.update(tasks)
      .set({
        status: "completed",
        progress: "100.00",
        outputData: outputData || {},
        completedAt: now,
        updatedAt: now,
      })
      .where(eq(tasks.id, taskId));

    // Decrement agent task count
    if (task[0].agentId) {
      await db.update(agents)
        .set({ currentTaskCount: sql`GREATEST(0, ${agents.currentTaskCount} - 1)`, updatedAt: new Date() })
        .where(eq(agents.id, task[0].agentId));
    }

    await db.insert(executionHistory).values({
      executionType: "task",
      entityId: taskId,
      entityType: "task",
      status: "completed",
      completedAt: now,
      outputData: outputData || {},
    });
  }

  async failTask(taskId: number, errorMessage: string, errorDetails?: Record<string, unknown>): Promise<void> {
    const db = getDb();
    const task = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
    if (!task[0]) return;

    const retryCount = Number(task[0].retryCount) + 1;
    const maxRetries = Number(task[0].maxRetries);

    if (retryCount <= maxRetries) {
      // Retry
      await db.update(tasks)
        .set({
          status: "retrying",
          retryCount,
          errorMessage,
          errorDetails: errorDetails || {},
          updatedAt: new Date(),
        })
        .where(eq(tasks.id, taskId));

      // Re-queue with delay
      setTimeout(() => {
        taskQueue.enqueue(taskId, (task[0].priority as TaskPriority) || "normal");
      }, Number(task[0].retryDelaySeconds) * 1000);
    } else {
      // Final failure
      const now = new Date();
      await db.update(tasks)
        .set({
          status: "failed",
          retryCount,
          errorMessage,
          errorDetails: errorDetails || {},
          completedAt: now,
          updatedAt: now,
        })
        .where(eq(tasks.id, taskId));

      // Decrement agent task count
      if (task[0].agentId) {
        await db.update(agents)
          .set({ currentTaskCount: sql`GREATEST(0, ${agents.currentTaskCount} - 1)`, updatedAt: new Date() })
          .where(eq(agents.id, task[0].agentId));
      }

      await db.insert(executionHistory).values({
        executionType: "task",
        entityId: taskId,
        entityType: "task",
        status: "failed",
        errorData: { message: errorMessage, details: errorDetails },
      });
    }
  }

  async cancelTask(taskId: number): Promise<void> {
    const db = getDb();
    const now = new Date();

    const task = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
    if (!task[0]) return;

    await db.update(tasks)
      .set({ status: "cancelled", completedAt: now, updatedAt: now })
      .where(eq(tasks.id, taskId));

    taskQueue.remove(taskId);

    // Decrement agent task count
    if (task[0].agentId && task[0].status === "running") {
      await db.update(agents)
        .set({ currentTaskCount: sql`GREATEST(0, ${agents.currentTaskCount} - 1)`, updatedAt: new Date() })
        .where(eq(agents.id, task[0].agentId));
    }
  }

  async checkDependencies(taskId: number): Promise<boolean> {
    const db = getDb();
    const task = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
    if (!task[0]) return false;

    const deps = (task[0].dependencies as number[]) || [];
    if (deps.length === 0) return true;

    const depTasks = await db.select().from(tasks).where(sql`${tasks.id} IN (${deps.join(",")})`);
    return depTasks.every((t) => t.status === "completed");
  }

  async getNextQueuedTask(): Promise<typeof tasks.$inferSelect | null> {
    const taskId = taskQueue.peek();
    if (!taskId) return null;

    const db = getDb();
    const task = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
    if (!task[0]) {
      taskQueue.dequeue(); // Remove stale entry
      return this.getNextQueuedTask(); // Try next
    }

    // Check dependencies
    if (!(await this.checkDependencies(taskId))) {
      taskQueue.dequeue(); // Skip for now, will be re-queued when deps complete
      return this.getNextQueuedTask();
    }

    return task[0];
  }

  async getStats(): Promise<{
    total: number;
    byStatus: Record<string, number>;
    byPriority: Record<string, number>;
    byType: Record<string, number>;
    overdue: number;
  }> {
    const db = getDb();
    const allTasks = await db.select().from(tasks);
    const now = new Date();

    const byStatus: Record<string, number> = {};
    const byPriority: Record<string, number> = {};
    const byType: Record<string, number> = {};

    for (const task of allTasks) {
      byStatus[task.status] = (byStatus[task.status] || 0) + 1;
      byPriority[task.priority] = (byPriority[task.priority] || 0) + 1;
      byType[task.taskType] = (byType[task.taskType] || 0) + 1;
    }

    return {
      total: allTasks.length,
      byStatus,
      byPriority,
      byType,
      overdue: allTasks.filter((t) => t.dueDate && t.dueDate < now && t.status !== "completed" && t.status !== "cancelled").length,
    };
  }
}

export const taskManager = new TaskManager();

// ============================================================
// TASK SCHEDULER - Handle scheduled tasks
// ============================================================
export class TaskScheduler {
  private scheduledTasks: Map<number, ReturnType<typeof setTimeout>> = new Map();

  scheduleTask(taskId: number, executeAt: Date): void {
    this.clearSchedule(taskId);
    const delay = executeAt.getTime() - Date.now();
    if (delay <= 0) return;

    const timeout = setTimeout(async () => {
      taskQueue.enqueue(taskId, "normal");
      this.scheduledTasks.delete(taskId);
    }, delay);

    this.scheduledTasks.set(taskId, timeout);
  }

  clearSchedule(taskId: number): void {
    const existing = this.scheduledTasks.get(taskId);
    if (existing) {
      clearTimeout(existing);
      this.scheduledTasks.delete(taskId);
    }
  }

  clearAll(): void {
    for (const [, timeout] of this.scheduledTasks) {
      clearTimeout(timeout);
    }
    this.scheduledTasks.clear();
  }
}

export const taskScheduler = new TaskScheduler();

// ============================================================
// TASK VALIDATION
// ============================================================
export class TaskValidator {
  validate(input: CreateTaskInput): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!input.title || input.title.trim().length === 0) {
      errors.push("Task title is required");
    }

    if (!input.taskType) {
      errors.push("Task type is required");
    }

    if (input.title && input.title.length > 500) {
      errors.push("Task title must be less than 500 characters");
    }

    if (input.timeoutSeconds && input.timeoutSeconds < 1) {
      errors.push("Timeout must be at least 1 second");
    }

    if (input.maxRetries && input.maxRetries > 10) {
      errors.push("Max retries cannot exceed 10");
    }

    return { valid: errors.length === 0, errors };
  }
}

export const taskValidator = new TaskValidator();

// ============================================================
// TASK TIMEOUT MANAGER
// ============================================================
export class TaskTimeoutManager {
  private timeouts: Map<number, ReturnType<typeof setTimeout>> = new Map();

  startTimeout(taskId: number, timeoutSeconds: number): void {
    this.clearTimeout(taskId);
    const timeout = setTimeout(async () => {
      const db = getDb();
      const task = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
      if (task[0] && task[0].status === "running") {
        await db.update(tasks)
          .set({ status: "timed_out", completedAt: new Date(), updatedAt: new Date() })
          .where(eq(tasks.id, taskId));
      }
      this.timeouts.delete(taskId);
    }, timeoutSeconds * 1000);

    this.timeouts.set(taskId, timeout);
  }

  clearTimeout(taskId: number): void {
    const existing = this.timeouts.get(taskId);
    if (existing) {
      clearTimeout(existing);
      this.timeouts.delete(taskId);
    }
  }

  clearAll(): void {
    for (const [, timeout] of this.timeouts) {
      clearTimeout(timeout);
    }
    this.timeouts.clear();
  }
}

export const taskTimeoutManager = new TaskTimeoutManager();
