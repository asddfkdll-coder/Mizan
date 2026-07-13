// ============================================================
// Module 6: Notification Engine
// ============================================================
// Desktop Notifications, Alerts, Warnings, Information Messages,
// Task Completion, Approval Requests, Error Notifications, Reminder System

import { getDb } from "../../queries/connection";
import { notifications, tasks, workflowInstances, approvalRequests, agents } from "../../../db/schema";
import { eq, and, desc, sql, gte, isNull } from "drizzle-orm";

// ============================================================
// TYPES
// ============================================================
export type NotificationType = "info" | "success" | "warning" | "error" | "alert" | "task_completed" | "approval_request" | "reminder" | "system";
export type NotificationChannel = "desktop" | "email" | "sms" | "push" | "in_app" | "webhook";
export type NotificationStatus = "pending" | "sent" | "delivered" | "read" | "failed" | "dismissed";
export type NotificationPriority = "low" | "normal" | "high" | "urgent";

export interface CreateNotificationInput {
  title: string;
  body?: string;
  notificationType: NotificationType;
  channel?: NotificationChannel;
  priority?: NotificationPriority;
  userId?: number;
  agentId?: number;
  taskId?: number;
  workflowInstanceId?: number;
  approvalRequestId?: number;
  actionUrl?: string;
  actionLabel?: string;
  data?: Record<string, unknown>;
  expiresAt?: Date;
}

// ============================================================
// NOTIFICATION ENGINE
// ============================================================
export class NotificationEngine {
  private handlers: Map<NotificationChannel, Array<(notif: typeof notifications.$inferSelect) => Promise<boolean>>> = new Map();

  registerHandler(channel: NotificationChannel, handler: (notif: typeof notifications.$inferSelect) => Promise<boolean>): void {
    const existing = this.handlers.get(channel) || [];
    existing.push(handler);
    this.handlers.set(channel, existing);
  }

  async createNotification(input: CreateNotificationInput): Promise<number> {
    const db = getDb();

    const result = await db.insert(notifications).values({
      title: input.title,
      body: input.body,
      notificationType: input.notificationType,
      channel: input.channel || "in_app",
      priority: input.priority || "normal",
      userId: input.userId,
      agentId: input.agentId,
      taskId: input.taskId,
      workflowInstanceId: input.workflowInstanceId,
      approvalRequestId: input.approvalRequestId,
      actionUrl: input.actionUrl,
      actionLabel: input.actionLabel,
      data: input.data || {},
      expiresAt: input.expiresAt,
      status: "pending",
    });

    const notificationId = Number(result[0].insertId);

    // Auto-send for high priority
    if (input.priority === "high" || input.priority === "urgent") {
      await this.sendNotification(notificationId);
    }

    return notificationId;
  }

  async sendNotification(notificationId: number): Promise<boolean> {
    const db = getDb();
    const notif = await db.select().from(notifications).where(eq(notifications.id, notificationId)).limit(1);
    if (!notif[0]) return false;

    const channel = notif[0].channel as NotificationChannel;
    const handlers = this.handlers.get(channel) || [];

    let success = false;
    for (const handler of handlers) {
      try {
        success = await handler(notif[0]);
        if (success) break;
      } catch {
        continue;
      }
    }

    // Default: mark as sent
    await db.update(notifications)
      .set({
        status: success ? "sent" : "failed",
        sentAt: new Date(),
      })
      .where(eq(notifications.id, notificationId));

    return success;
  }

  async markDelivered(notificationId: number): Promise<void> {
    const db = getDb();
    await db.update(notifications)
      .set({ status: "delivered", deliveredAt: new Date() })
      .where(eq(notifications.id, notificationId));
  }

  async markRead(notificationId: number): Promise<void> {
    const db = getDb();
    await db.update(notifications)
      .set({ status: "read", readAt: new Date() })
      .where(eq(notifications.id, notificationId));
  }

  async dismissNotification(notificationId: number): Promise<void> {
    const db = getDb();
    await db.update(notifications)
      .set({ status: "dismissed", dismissedAt: new Date() })
      .where(eq(notifications.id, notificationId));
  }

  async getNotification(notificationId: number) {
    const db = getDb();
    const result = await db.select().from(notifications).where(eq(notifications.id, notificationId)).limit(1);
    return result[0] || null;
  }

  async listNotifications(filters?: {
    userId?: number;
    status?: NotificationStatus;
    type?: NotificationType;
    priority?: NotificationPriority;
    unreadOnly?: boolean;
  }, limit = 50, offset = 0) {
    const db = getDb();
    const conditions = [];

    if (filters?.userId) conditions.push(eq(notifications.userId, filters.userId));
    if (filters?.status) conditions.push(eq(notifications.status, filters.status));
    if (filters?.type) conditions.push(eq(notifications.notificationType, filters.type));
    if (filters?.priority) conditions.push(eq(notifications.priority, filters.priority));
    if (filters?.unreadOnly) conditions.push(sql`${notifications.status} IN ('pending', 'sent', 'delivered')`);

    if (conditions.length > 0) {
      return db.select().from(notifications)
        .where(and(...conditions))
        .orderBy(desc(notifications.createdAt))
        .limit(limit)
        .offset(offset);
    }

    return db.select().from(notifications)
      .orderBy(desc(notifications.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getUnreadCount(userId?: number): Promise<number> {
    const db = getDb();
    const conditions = [sql`${notifications.status} IN ('pending', 'sent', 'delivered')`];
    if (userId) conditions.push(eq(notifications.userId, userId));

    const result = await db.select({ count: sql<number>`count(*)` })
      .from(notifications)
      .where(and(...conditions));

    return result[0]?.count || 0;
  }

  async dismissAll(userId?: number): Promise<void> {
    const db = getDb();
    if (userId) {
      await db.update(notifications)
        .set({ status: "dismissed", dismissedAt: new Date() })
        .where(and(eq(notifications.userId, userId), sql`${notifications.status} != 'dismissed'`));
    } else {
      await db.update(notifications)
        .set({ status: "dismissed", dismissedAt: new Date() })
        .where(sql`${notifications.status} != 'dismissed'`);
    }
  }

  // Quick notification creators
  async notifyTaskCompleted(taskId: number, userId?: number): Promise<number> {
    return this.createNotification({
      title: "Task Completed",
      body: `Task #${taskId} has been completed successfully`,
      notificationType: "task_completed",
      priority: "normal",
      taskId,
      userId,
    });
  }

  async notifyApprovalRequest(requestId: number, approverId: number): Promise<number> {
    return this.createNotification({
      title: "Approval Request",
      body: `You have a new approval request (#${requestId}) awaiting your decision`,
      notificationType: "approval_request",
      priority: "high",
      approvalRequestId: requestId,
      userId: approverId,
      actionUrl: `/approvals/${requestId}`,
      actionLabel: "Review Request",
    });
  }

  async notifyError(error: string, userId?: number, details?: Record<string, unknown>): Promise<number> {
    return this.createNotification({
      title: "System Error",
      body: error,
      notificationType: "error",
      priority: "urgent",
      userId,
      data: details || {},
    });
  }

  async notifyAlert(title: string, message: string, priority: NotificationPriority = "high", userId?: number): Promise<number> {
    return this.createNotification({
      title,
      body: message,
      notificationType: "alert",
      priority,
      userId,
    });
  }

  async sendReminder(title: string, message: string, userId?: number, actionUrl?: string): Promise<number> {
    return this.createNotification({
      title: `Reminder: ${title}`,
      body: message,
      notificationType: "reminder",
      priority: "normal",
      userId,
      actionUrl,
      actionLabel: actionUrl ? "View" : undefined,
    });
  }
}

export const notificationEngine = new NotificationEngine();

// ============================================================
// REMINDER SYSTEM
// ============================================================
export class ReminderSystem {
  private scheduledReminders: Map<number, ReturnType<typeof setTimeout>> = new Map();

  scheduleReminder(
    reminderId: number,
    remindAt: Date,
    callback: () => void
  ): void {
    this.cancelReminder(reminderId);
    const delay = remindAt.getTime() - Date.now();
    if (delay <= 0) {
      callback();
      return;
    }

    const timeout = setTimeout(callback, delay);
    this.scheduledReminders.set(reminderId, timeout);
  }

  cancelReminder(reminderId: number): void {
    const existing = this.scheduledReminders.get(reminderId);
    if (existing) {
      clearTimeout(existing);
      this.scheduledReminders.delete(reminderId);
    }
  }

  cancelAll(): void {
    for (const [, timeout] of this.scheduledReminders) {
      clearTimeout(timeout);
    }
    this.scheduledReminders.clear();
  }

  async getDueReminders() {
    const db = getDb();
    const now = new Date();
    // Return notifications of type 'reminder' that are pending and due
    return db.select().from(notifications)
      .where(
        and(
          eq(notifications.notificationType, "reminder"),
          eq(notifications.status, "pending"),
          gte(notifications.createdAt, new Date(now.getTime() - 24 * 60 * 60 * 1000))
        )
      )
      .orderBy(notifications.createdAt);
  }
}

export const reminderSystem = new ReminderSystem();
