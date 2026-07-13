// ============================================================
// Phase 5: Schedule Router
// ============================================================

import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { schedulerEngine, calendarRules, cronParser } from "../core/scheduler";
import { getDb } from "../queries/connection";
import { schedules } from "../../db/schema";
import { eq, and, desc, gte } from "drizzle-orm";

export const scheduleRouter = createRouter({
  create: publicQuery
    .input(z.object({
      name: z.string().min(1).max(255),
      description: z.string().optional(),
      scheduleType: z.enum(["daily", "weekly", "monthly", "yearly", "cron", "interval", "one_time", "startup", "shutdown", "idle", "conditional"]),
      cronExpression: z.string().optional(),
      intervalSeconds: z.number().int().positive().optional(),
      executeAt: z.string().optional(),
      timezone: z.string().optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      workflowId: z.number().int().positive().optional(),
      taskTemplate: z.record(z.unknown()).optional(),
      inputData: z.record(z.unknown()).optional(),
      businessHoursOnly: z.boolean().optional(),
      skipHolidays: z.boolean().optional(),
      maxExecutions: z.number().int().positive().optional(),
      createdBy: z.number().int().positive().optional(),
    }))
    .mutation(async ({ input }) => {
      const scheduleId = await schedulerEngine.createSchedule({
        ...input,
        executeAt: input.executeAt ? new Date(input.executeAt) : undefined,
        startDate: input.startDate ? new Date(input.startDate) : undefined,
        endDate: input.endDate ? new Date(input.endDate) : undefined,
      });
      return schedulerEngine.getSchedule(scheduleId);
    }),

  getById: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => schedulerEngine.getSchedule(input.id)),

  list: publicQuery
    .input(z.object({
      status: z.enum(["active", "paused", "expired", "error"]).optional(),
      type: z.enum(["daily", "weekly", "monthly", "yearly", "cron", "interval", "one_time", "startup", "shutdown", "idle", "conditional"]).optional(),
      active: z.boolean().optional(),
      limit: z.number().int().min(1).max(100).default(50),
    }).optional())
    .query(async ({ input }) => schedulerEngine.listSchedules(input)),

  pause: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await schedulerEngine.pauseSchedule(input.id);
      return { success: true };
    }),

  resume: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await schedulerEngine.resumeSchedule(input.id);
      return { success: true };
    }),

  delete: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await schedulerEngine.deleteSchedule(input.id);
      return { success: true };
    }),

  executeNow: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await schedulerEngine.executeSchedule(input.id);
      return { success: true };
    }),

  upcoming: publicQuery
    .input(z.object({ limit: z.number().int().default(10) }).optional())
    .query(async ({ input }) => schedulerEngine.getUpcomingExecutions(input?.limit)),

  isHoliday: publicQuery
    .input(z.object({ date: z.string(), calendar: z.string().optional() }))
    .query(async ({ input }) => ({
      isHoliday: calendarRules.isHoliday(new Date(input.date), input.calendar),
    })),

  isBusinessDay: publicQuery
    .input(z.object({ date: z.string(), calendar: z.string().optional() }))
    .query(async ({ input }) => ({
      isBusinessDay: calendarRules.isBusinessDay(new Date(input.date), input.calendar),
    })),

  parseCron: publicQuery
    .input(z.object({ expression: z.string() }))
    .query(async ({ input }) => {
      const nextExecution = cronParser.getNextExecution(input.expression);
      return { nextExecution };
    }),
});
