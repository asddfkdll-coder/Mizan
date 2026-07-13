// ============================================================
// Phase 5: Task Router
// ============================================================

import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { taskManager, taskValidator, taskQueue } from "../core/task-manager";
import { getDb } from "../queries/connection";
import { tasks } from "../../db/schema";
import { eq, and, desc } from "drizzle-orm";

export const taskRouter = createRouter({
  create: publicQuery
    .input(z.object({
      title: z.string().min(1).max(500),
      description: z.string().optional(),
      taskType: z.enum(["accounting_operation", "workflow_step", "notification", "approval", "data_sync", "report_generation", "backup", "cleanup", "custom"]),
      priority: z.enum(["critical", "high", "normal", "low"]).optional(),
      agentId: z.number().int().positive().optional(),
      workflowInstanceId: z.number().int().positive().optional(),
      parentTaskId: z.number().int().positive().optional(),
      dependencies: z.array(z.number().int().positive()).optional(),
      inputData: z.record(z.unknown()).optional(),
      scheduledAt: z.string().optional(),
      dueDate: z.string().optional(),
      timeoutSeconds: z.number().int().min(1).max(86400).optional(),
      maxRetries: z.number().int().min(0).max(10).optional(),
      retryDelaySeconds: z.number().int().optional(),
      tags: z.array(z.string()).optional(),
      createdBy: z.number().int().positive().optional(),
    }))
    .mutation(async ({ input }) => {
      const validation = taskValidator.validate(input);
      if (!validation.valid) throw new Error(validation.errors.join(", "));

      const taskId = await taskManager.createTask({
        ...input,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : undefined,
        dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
      });
      return taskManager.getTask(taskId);
    }),

  getById: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => taskManager.getTask(input.id)),

  list: publicQuery
    .input(z.object({
      status: z.enum(["pending", "queued", "assigned", "running", "paused", "completed", "failed", "cancelled", "timed_out", "retrying"]).optional(),
      priority: z.enum(["critical", "high", "normal", "low"]).optional(),
      taskType: z.enum(["accounting_operation", "workflow_step", "notification", "approval", "data_sync", "report_generation", "backup", "cleanup", "custom"]).optional(),
      agentId: z.number().int().positive().optional(),
      workflowInstanceId: z.number().int().positive().optional(),
      limit: z.number().int().min(1).max(100).default(50),
      offset: z.number().int().min(0).default(0),
    }).optional())
    .query(async ({ input }) => taskManager.listTasks(input, input?.limit, input?.offset)),

  assign: publicQuery
    .input(z.object({ taskId: z.number().int().positive(), agentId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const success = await taskManager.assignTask(input.taskId, input.agentId);
      return { success };
    }),

  start: publicQuery
    .input(z.object({ taskId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await taskManager.startTask(input.taskId);
      return { success: true };
    }),

  updateProgress: publicQuery
    .input(z.object({ taskId: z.number().int().positive(), progress: z.number().min(0).max(100) }))
    .mutation(async ({ input }) => {
      await taskManager.updateProgress(input.taskId, input.progress);
      return { success: true };
    }),

  complete: publicQuery
    .input(z.object({ taskId: z.number().int().positive(), outputData: z.record(z.unknown()).optional() }))
    .mutation(async ({ input }) => {
      await taskManager.completeTask(input.taskId, input.outputData);
      return { success: true };
    }),

  fail: publicQuery
    .input(z.object({ taskId: z.number().int().positive(), errorMessage: z.string(), errorDetails: z.record(z.unknown()).optional() }))
    .mutation(async ({ input }) => {
      await taskManager.failTask(input.taskId, input.errorMessage, input.errorDetails);
      return { success: true };
    }),

  cancel: publicQuery
    .input(z.object({ taskId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await taskManager.cancelTask(input.taskId);
      return { success: true };
    }),

  nextQueued: publicQuery.query(async () => taskManager.getNextQueuedTask()),

  getQueue: publicQuery.query(async () => ({
    queue: taskQueue.getQueue(),
    size: taskQueue.size(),
  })),

  getStats: publicQuery.query(async () => taskManager.getStats()),
});
