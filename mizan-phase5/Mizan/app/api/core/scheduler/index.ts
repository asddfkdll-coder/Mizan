// ============================================================
// Module 4: Scheduler Engine
// ============================================================
// Daily, Weekly, Monthly, Yearly, Custom, Recurring,
// Startup, Shutdown, Idle, Delayed, Calendar Rules,
// Business Hours, Holiday Rules

import { getDb } from "../../queries/connection";
import { schedules, workflowInstances, tasks, executionHistory } from "../../../db/schema";
import { eq, and, desc, sql, gte, lte } from "drizzle-orm";

// ============================================================
// TYPES
// ============================================================
export type ScheduleType = "daily" | "weekly" | "monthly" | "yearly" | "cron" | "interval" | "one_time" | "startup" | "shutdown" | "idle" | "conditional";
export type ScheduleStatus = "active" | "paused" | "expired" | "error";

export interface CreateScheduleInput {
  name: string;
  description?: string;
  scheduleType: ScheduleType;
  cronExpression?: string;
  intervalSeconds?: number;
  executeAt?: Date;
  timezone?: string;
  startDate?: Date;
  endDate?: Date;
  workflowId?: number;
  taskTemplate?: Record<string, unknown>;
  inputData?: Record<string, unknown>;
  businessHoursOnly?: boolean;
  skipHolidays?: boolean;
  holidayCalendar?: string;
  maxExecutions?: number;
  maxConsecutiveFailures?: number;
  createdBy?: number;
}

// ============================================================
// SAUDI HOLIDAYS
// ============================================================
const SAUDI_HOLIDAYS_2026 = [
  "2026-02-17", "2026-02-18", "2026-02-19", "2026-02-20", "2026-02-21", // Eid Al-Fitr
  "2026-03-23", "2026-03-24", "2026-03-25", "2026-03-26", "2026-03-27", // Eid Al-Fitr continued
  "2026-05-27", "2026-05-28", "2026-05-29", "2026-05-30", "2026-05-31", // Eid Al-Adha
  "2026-06-01", "2026-06-02", "2026-06-03", // Eid Al-Adha continued
  "2026-09-23", // Saudi National Day
];

// ============================================================
// CALENDAR RULES
// ============================================================
export class CalendarRules {
  private holidays: Set<string> = new Set(SAUDI_HOLIDAYS_2026);

  isHoliday(date: Date, calendar: string = "saudi"): boolean {
    const dateStr = date.toISOString().split("T")[0];
    if (calendar === "saudi") return this.holidays.has(dateStr);
    return false;
  }

  isWeekend(date: Date): boolean {
    const day = date.getDay();
    // Saudi weekend: Friday (5) and Saturday (6)
    return day === 5 || day === 6;
  }

  isBusinessDay(date: Date, calendar?: string): boolean {
    return !this.isWeekend(date) && !this.isHoliday(date, calendar);
  }

  getNextBusinessDay(date: Date, calendar?: string): Date {
    const next = new Date(date);
    next.setDate(next.getDate() + 1);
    while (!this.isBusinessDay(next, calendar)) {
      next.setDate(next.getDate() + 1);
    }
    return next;
  }

  isBusinessHours(date: Date, startHour = 8, endHour = 17): boolean {
    const hour = date.getHours();
    return this.isBusinessDay(date) && hour >= startHour && hour < endHour;
  }

  addBusinessDays(date: Date, days: number, calendar?: string): Date {
    const result = new Date(date);
    let added = 0;
    while (added < days) {
      result.setDate(result.getDate() + 1);
      if (this.isBusinessDay(result, calendar)) added++;
    }
    return result;
  }
}

export const calendarRules = new CalendarRules();

// ============================================================
// CRON PARSER - Simple cron expression parser
// ============================================================
export class CronParser {
  parse(cronExpression: string): { minute: number[]; hour: number[]; dayOfMonth: number[]; month: number[]; dayOfWeek: number[] } {
    const parts = cronExpression.split(" ");
    if (parts.length !== 5) throw new Error("Invalid cron expression: expected 5 parts");

    return {
      minute: this.expandField(parts[0], 0, 59),
      hour: this.expandField(parts[1], 0, 23),
      dayOfMonth: this.expandField(parts[2], 1, 31),
      month: this.expandField(parts[3], 1, 12),
      dayOfWeek: this.expandField(parts[4], 0, 6),
    };
  }

  getNextExecution(cronExpression: string, fromDate: Date = new Date()): Date {
    const schedule = this.parse(cronExpression);
    const next = new Date(fromDate);
    next.setMinutes(next.getMinutes() + 1);
    next.setSeconds(0);
    next.setMilliseconds(0);

    // Simple brute-force approach - find next matching time within a year
    const maxIterations = 366 * 24 * 60;
    for (let i = 0; i < maxIterations; i++) {
      if (
        schedule.minute.includes(next.getMinutes()) &&
        schedule.hour.includes(next.getHours()) &&
        schedule.dayOfMonth.includes(next.getDate()) &&
        schedule.month.includes(next.getMonth() + 1) &&
        schedule.dayOfWeek.includes(next.getDay())
      ) {
        return next;
      }
      next.setMinutes(next.getMinutes() + 1);
    }

    throw new Error("Could not find next execution time");
  }

  private expandField(field: string, min: number, max: number): number[] {
    if (field === "*") return Array.from({ length: max - min + 1 }, (_, i) => i + min);
    if (field === "?") return [];

    const result = new Set<number>();
    const parts = field.split(",");

    for (const part of parts) {
      if (part.includes("/")) {
        const [range, step] = part.split("/");
        const stepNum = parseInt(step);
        const [start, end] = range === "*" ? [min, max] : range.split("-").map(Number);
        for (let i = start; i <= end; i += stepNum) result.add(i);
      } else if (part.includes("-")) {
        const [start, end] = part.split("-").map(Number);
        for (let i = start; i <= end; i++) result.add(i);
      } else {
        result.add(parseInt(part));
      }
    }

    return Array.from(result);
  }
}

export const cronParser = new CronParser();

// ============================================================
// SCHEDULER ENGINE
// ============================================================
export class SchedulerEngine {
  private scheduledTimers: Map<number, ReturnType<typeof setTimeout>> = new Map();

  async createSchedule(input: CreateScheduleInput): Promise<number> {
    const db = getDb();

    // Calculate next execution
    let nextExecution: Date | undefined;
    if (input.executeAt) {
      nextExecution = input.executeAt;
    } else if (input.cronExpression) {
      nextExecution = cronParser.getNextExecution(input.cronExpression);
    } else if (input.intervalSeconds) {
      nextExecution = new Date(Date.now() + input.intervalSeconds * 1000);
    }

    const result = await db.insert(schedules).values({
      name: input.name,
      description: input.description,
      scheduleType: input.scheduleType,
      cronExpression: input.cronExpression,
      intervalSeconds: input.intervalSeconds,
      executeAt: input.executeAt,
      timezone: input.timezone || "Asia/Riyadh",
      startDate: input.startDate,
      endDate: input.endDate,
      workflowId: input.workflowId,
      taskTemplate: input.taskTemplate || {},
      inputData: input.inputData || {},
      businessHoursOnly: input.businessHoursOnly ?? true,
      skipHolidays: input.skipHolidays ?? true,
      holidayCalendar: input.holidayCalendar || "saudi",
      nextExecutionAt: nextExecution,
      maxExecutions: input.maxExecutions,
      maxConsecutiveFailures: input.maxConsecutiveFailures || 5,
      isActive: true,
      createdBy: input.createdBy,
    });

    const scheduleId = Number(result[0].insertId);

    // Schedule the execution
    if (nextExecution) {
      this.scheduleExecution(scheduleId, nextExecution);
    }

    return scheduleId;
  }

  async executeSchedule(scheduleId: number): Promise<void> {
    const db = getDb();
    const schedule = await db.select().from(schedules).where(eq(schedules.id, scheduleId)).limit(1);
    if (!schedule[0] || !schedule[0].isActive) return;

    const s = schedule[0];

    // Check business hours
    if (s.businessHoursOnly && !calendarRules.isBusinessHours(new Date())) {
      // Reschedule for next business hour
      const nextBusiness = calendarRules.getNextBusinessDay(new Date());
      nextBusiness.setHours(8, 0, 0, 0);
      await this.reschedule(scheduleId, nextBusiness);
      return;
    }

    // Check holidays
    if (s.skipHolidays && calendarRules.isHoliday(new Date(), s.holidayCalendar || "saudi")) {
      const nextDay = calendarRules.getNextBusinessDay(new Date());
      await this.reschedule(scheduleId, nextDay);
      return;
    }

    try {
      // Execute workflow if linked
      if (s.workflowId) {
        await db.insert(workflowInstances).values({
          workflowId: s.workflowId,
          status: "pending",
          inputData: s.inputData || {},
          triggeredBy: `schedule:${scheduleId}`,
        });
      }

      // Or create task
      if (s.taskTemplate && Object.keys(s.taskTemplate).length > 0) {
        const template = s.taskTemplate as { title?: string; taskType?: string };
        await db.insert(tasks).values({
          title: template.title || `Scheduled: ${s.name}`,
          taskType: (template.taskType as "accounting_operation" | "workflow_step" | "notification" | "approval" | "data_sync" | "report_generation" | "backup" | "cleanup" | "custom") || "custom",
          status: "queued",
          inputData: s.inputData || {},
        });
      }

      // Update execution count
      const newCount = Number(s.executionCount) + 1;
      const isExpired = s.maxExecutions && newCount >= s.maxExecutions;

      await db.update(schedules)
        .set({
          lastExecutedAt: new Date(),
          executionCount: newCount,
          consecutiveFailures: 0,
          status: isExpired ? "expired" : "active",
          isActive: !isExpired,
          updatedAt: new Date(),
        })
        .where(eq(schedules.id, scheduleId));

      // Log execution
      await db.insert(executionHistory).values({
        executionType: "schedule",
        entityId: scheduleId,
        entityType: "schedule",
        status: "completed",
      });

      // Schedule next execution if recurring
      if (!isExpired && (s.scheduleType !== "one_time" && s.scheduleType !== "startup" && s.scheduleType !== "shutdown")) {
        await this.scheduleNextExecution(scheduleId);
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Unknown error";
      const newFailures = Number(s.consecutiveFailures) + 1;
      const shouldDeactivate = s.maxConsecutiveFailures && newFailures >= s.maxConsecutiveFailures;

      await db.update(schedules)
        .set({
          failureCount: sql`${schedules.failureCount} + 1`,
          consecutiveFailures: newFailures,
          status: shouldDeactivate ? "error" : s.status,
          isActive: !shouldDeactivate,
          updatedAt: new Date(),
        })
        .where(eq(schedules.id, scheduleId));

      await db.insert(executionHistory).values({
        executionType: "schedule",
        entityId: scheduleId,
        entityType: "schedule",
        status: "failed",
        errorData: { message: errorMsg },
      });
    }
  }

  private scheduleExecution(scheduleId: number, at: Date): void {
    this.clearSchedule(scheduleId);
    const delay = at.getTime() - Date.now();
    if (delay <= 0) return;

    const timer = setTimeout(() => {
      this.executeSchedule(scheduleId).catch(() => {});
    }, delay);

    this.scheduledTimers.set(scheduleId, timer);
  }

  private async scheduleNextExecution(scheduleId: number): Promise<void> {
    const db = getDb();
    const schedule = await db.select().from(schedules).where(eq(schedules.id, scheduleId)).limit(1);
    if (!schedule[0]) return;

    const s = schedule[0];
    let nextExec: Date | undefined;

    switch (s.scheduleType) {
      case "daily": {
        nextExec = new Date();
        nextExec.setDate(nextExec.getDate() + 1);
        nextExec.setHours(0, 0, 0, 0);
        break;
      }
      case "weekly": {
        nextExec = new Date();
        nextExec.setDate(nextExec.getDate() + 7);
        break;
      }
      case "monthly": {
        nextExec = new Date();
        nextExec.setMonth(nextExec.getMonth() + 1);
        break;
      }
      case "yearly": {
        nextExec = new Date();
        nextExec.setFullYear(nextExec.getFullYear() + 1);
        break;
      }
      case "cron": {
        if (s.cronExpression) {
          nextExec = cronParser.getNextExecution(s.cronExpression);
        }
        break;
      }
      case "interval": {
        if (s.intervalSeconds) {
          nextExec = new Date(Date.now() + s.intervalSeconds * 1000);
        }
        break;
      }
    }

    if (nextExec) {
      // Check end date
      if (s.endDate && nextExec > s.endDate) {
        await db.update(schedules).set({ status: "expired", isActive: false, updatedAt: new Date() }).where(eq(schedules.id, scheduleId));
        return;
      }

      await db.update(schedules).set({ nextExecutionAt: nextExec, updatedAt: new Date() }).where(eq(schedules.id, scheduleId));
      this.scheduleExecution(scheduleId, nextExec);
    }
  }

  private async reschedule(scheduleId: number, at: Date): Promise<void> {
    const db = getDb();
    await db.update(schedules).set({ nextExecutionAt: at, updatedAt: new Date() }).where(eq(schedules.id, scheduleId));
    this.scheduleExecution(scheduleId, at);
  }

  private clearSchedule(scheduleId: number): void {
    const timer = this.scheduledTimers.get(scheduleId);
    if (timer) {
      clearTimeout(timer);
      this.scheduledTimers.delete(scheduleId);
    }
  }

  async pauseSchedule(scheduleId: number): Promise<void> {
    const db = getDb();
    await db.update(schedules).set({ status: "paused", isActive: false, updatedAt: new Date() }).where(eq(schedules.id, scheduleId));
    this.clearSchedule(scheduleId);
  }

  async resumeSchedule(scheduleId: number): Promise<void> {
    const db = getDb();
    await db.update(schedules).set({ status: "active", isActive: true, updatedAt: new Date() }).where(eq(schedules.id, scheduleId));
    await this.scheduleNextExecution(scheduleId);
  }

  async deleteSchedule(scheduleId: number): Promise<void> {
    this.clearSchedule(scheduleId);
    const db = getDb();
    await db.update(schedules).set({ status: "expired", isActive: false, updatedAt: new Date() }).where(eq(schedules.id, scheduleId));
  }

  async getSchedule(scheduleId: number) {
    const db = getDb();
    const result = await db.select().from(schedules).where(eq(schedules.id, scheduleId)).limit(1);
    return result[0] || null;
  }

  async listSchedules(filters?: { status?: ScheduleStatus; type?: ScheduleType; active?: boolean }) {
    const db = getDb();
    const conditions = [];
    if (filters?.status) conditions.push(eq(schedules.status, filters.status));
    if (filters?.type) conditions.push(eq(schedules.scheduleType, filters.type));
    if (filters?.active !== undefined) conditions.push(eq(schedules.isActive, filters.active));

    if (conditions.length > 0) {
      return db.select().from(schedules).where(and(...conditions)).orderBy(desc(schedules.createdAt));
    }
    return db.select().from(schedules).orderBy(desc(schedules.createdAt));
  }

  async getUpcomingExecutions(limit = 10) {
    const db = getDb();
    return db.select().from(schedules)
      .where(and(eq(schedules.isActive, true), gte(schedules.nextExecutionAt, new Date())))
      .orderBy(schedules.nextExecutionAt)
      .limit(limit);
  }

  shutdown(): void {
    for (const [, timer] of this.scheduledTimers) {
      clearTimeout(timer);
    }
    this.scheduledTimers.clear();
  }
}

export const schedulerEngine = new SchedulerEngine();
