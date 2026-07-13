// ============================================================
// Phase 5: Notification Router
// ============================================================

import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { notificationEngine, reminderSystem } from "../core/notification";
import { getDb } from "../queries/connection";
import { notifications } from "../../db/schema";
import { eq, and, desc, sql } from "drizzle-orm";

export const notificationRouter = createRouter({
  create: publicQuery
    .input(z.object({
      title: z.string().min(1).max(500),
      body: z.string().optional(),
      notificationType: z.enum(["info", "success", "warning", "error", "alert", "task_completed", "approval_request", "reminder", "system"]),
      channel: z.enum(["desktop", "email", "sms", "push", "in_app", "webhook"]).optional(),
      priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
      userId: z.number().int().positive().optional(),
      agentId: z.number().int().positive().optional(),
      taskId: z.number().int().positive().optional(),
      workflowInstanceId: z.number().int().positive().optional(),
      approvalRequestId: z.number().int().positive().optional(),
      actionUrl: z.string().optional(),
      actionLabel: z.string().optional(),
      data: z.record(z.unknown()).optional(),
    }))
    .mutation(async ({ input }) => {
      const notificationId = await notificationEngine.createNotification(input);
      return notificationEngine.getNotification(notificationId);
    }),

  getById: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => notificationEngine.getNotification(input.id)),

  list: publicQuery
    .input(z.object({
      userId: z.number().int().positive().optional(),
      status: z.enum(["pending", "sent", "delivered", "read", "failed", "dismissed"]).optional(),
      type: z.enum(["info", "success", "warning", "error", "alert", "task_completed", "approval_request", "reminder", "system"]).optional(),
      priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
      unreadOnly: z.boolean().optional(),
      limit: z.number().int().default(50),
      offset: z.number().int().default(0),
    }).optional())
    .query(async ({ input }) => notificationEngine.listNotifications(input, input?.limit, input?.offset)),

  markRead: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await notificationEngine.markRead(input.id);
      return { success: true };
    }),

  dismiss: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await notificationEngine.dismissNotification(input.id);
      return { success: true };
    }),

  dismissAll: publicQuery
    .input(z.object({ userId: z.number().int().positive().optional() }).optional())
    .mutation(async ({ input }) => {
      await notificationEngine.dismissAll(input?.userId);
      return { success: true };
    }),

  unreadCount: publicQuery
    .input(z.object({ userId: z.number().int().positive().optional() }).optional())
    .query(async ({ input }) => ({ count: await notificationEngine.getUnreadCount(input?.userId) })),

  // Quick notifications
  taskCompleted: publicQuery
    .input(z.object({ taskId: z.number().int().positive(), userId: z.number().int().positive().optional() }))
    .mutation(async ({ input }) => {
      const id = await notificationEngine.notifyTaskCompleted(input.taskId, input.userId);
      return { notificationId: id };
    }),

  approvalRequest: publicQuery
    .input(z.object({ requestId: z.number().int().positive(), approverId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const id = await notificationEngine.notifyApprovalRequest(input.requestId, input.approverId);
      return { notificationId: id };
    }),

  error: publicQuery
    .input(z.object({ error: z.string(), userId: z.number().int().positive().optional(), details: z.record(z.unknown()).optional() }))
    .mutation(async ({ input }) => {
      const id = await notificationEngine.notifyError(input.error, input.userId, input.details);
      return { notificationId: id };
    }),

  sendReminder: publicQuery
    .input(z.object({
      title: z.string(),
      message: z.string(),
      userId: z.number().int().positive().optional(),
      actionUrl: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const id = await notificationEngine.sendReminder(input.title, input.message, input.userId, input.actionUrl);
      return { notificationId: id };
    }),
});
