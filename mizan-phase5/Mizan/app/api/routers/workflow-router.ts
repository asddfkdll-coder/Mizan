// ============================================================
// Phase 5: Workflow Router
// ============================================================

import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { workflowManager, workflowRuntime, workflowMonitor, workflowStateMachine, workflowTemplates } from "../core/workflow-engine";
import { getDb } from "../queries/connection";
import { workflows, workflowInstances } from "../../db/schema";
import { eq, and, desc } from "drizzle-orm";

export const workflowRouter = createRouter({
  // Create workflow
  create: publicQuery
    .input(z.object({
      name: z.string().min(1).max(255),
      description: z.string().optional(),
      definition: z.object({
        steps: z.array(z.object({
          id: z.string(),
          name: z.string(),
          type: z.enum(["task", "condition", "parallel", "loop", "wait", "notification", "approval", "script"]),
          config: z.record(z.unknown()),
          nextSteps: z.array(z.string()).optional(),
          onError: z.string().optional(),
          timeout: z.number().optional(),
          retries: z.number().optional(),
        })),
        variables: z.record(z.unknown()).optional(),
        startStepId: z.string(),
      }),
      triggerType: z.enum(["manual", "scheduled", "event", "webhook", "api", "conditional"]).optional(),
      triggerConfig: z.record(z.unknown()).optional(),
      isTemplate: z.boolean().optional(),
      templateCategory: z.string().optional(),
      tags: z.array(z.string()).optional(),
      createdBy: z.number().int().positive().optional(),
    }))
    .mutation(async ({ input }) => {
      const workflowId = await workflowManager.createWorkflow(input);
      return workflowManager.getWorkflow(workflowId);
    }),

  // Get workflow
  getById: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => workflowManager.getWorkflow(input.id)),

  // List workflows
  list: publicQuery
    .input(z.object({
      status: z.enum(["draft", "active", "paused", "deprecated", "archived"]).optional(),
      isTemplate: z.boolean().optional(),
      search: z.string().optional(),
      limit: z.number().int().min(1).max(100).default(50),
      offset: z.number().int().min(0).default(0),
    }).optional())
    .query(async ({ input }) => workflowManager.listWorkflows(input)),

  // Activate/Deprecate
  activate: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await workflowManager.activateWorkflow(input.id);
      return workflowManager.getWorkflow(input.id);
    }),

  deprecate: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await workflowManager.deprecateWorkflow(input.id);
      return workflowManager.getWorkflow(input.id);
    }),

  // Templates
  getTemplates: publicQuery
    .input(z.object({ category: z.string().optional() }).optional())
    .query(async ({ input }) => {
      if (input?.category) return workflowTemplates.getByCategory(input.category);
      return workflowTemplates.getAll();
    }),

  createFromTemplate: publicQuery
    .input(z.object({
      templateName: z.string(),
      overrides: z.object({ name: z.string().optional() }).optional(),
      createdBy: z.number().int().positive().optional(),
    }))
    .mutation(async ({ input }) => {
      const template = workflowTemplates.createFromTemplate(input.templateName, input.overrides || {});
      if (!template) throw new Error("Template not found");
      const workflowId = await workflowManager.createWorkflow({
        name: template.name,
        description: template.description,
        definition: template.definition,
        triggerType: template.triggerType,
        triggerConfig: template.triggerConfig,
        createdBy: input.createdBy,
      });
      return workflowManager.getWorkflow(workflowId);
    }),

  // Runtime - Execute workflows
  start: publicQuery
    .input(z.object({
      workflowId: z.number().int().positive(),
      inputData: z.record(z.unknown()).optional(),
      triggeredBy: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const instanceId = await workflowRuntime.startWorkflow(input.workflowId, input.inputData || {}, input.triggeredBy);
      return { instanceId };
    }),

  advanceStep: publicQuery
    .input(z.object({
      instanceId: z.number().int().positive(),
      stepResult: z.record(z.unknown()).optional(),
    }))
    .mutation(async ({ input }) => {
      const advanced = await workflowRuntime.advanceStep(input.instanceId, input.stepResult);
      return { advanced };
    }),

  pauseInstance: publicQuery
    .input(z.object({ instanceId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await workflowRuntime.pauseWorkflow(input.instanceId);
      return { success: true };
    }),

  resumeInstance: publicQuery
    .input(z.object({ instanceId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await workflowRuntime.resumeWorkflow(input.instanceId);
      return { success: true };
    }),

  cancelInstance: publicQuery
    .input(z.object({ instanceId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await workflowRuntime.cancelWorkflow(input.instanceId);
      return { success: true };
    }),

  // Instance queries
  getInstance: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => {
      const db = getDb();
      const result = await db.select().from(workflowInstances).where(eq(workflowInstances.id, input.id)).limit(1);
      return result[0] || null;
    }),

  listInstances: publicQuery
    .input(z.object({
      workflowId: z.number().int().positive().optional(),
      status: z.enum(["pending", "running", "paused", "completed", "failed", "cancelled", "timed_out"]).optional(),
      limit: z.number().int().min(1).max(100).default(50),
    }).optional())
    .query(async ({ input }) => {
      const db = getDb();
      const conditions = [];
      if (input?.workflowId) conditions.push(eq(workflowInstances.workflowId, input.workflowId));
      if (input?.status) conditions.push(eq(workflowInstances.status, input.status));

      if (conditions.length > 0) {
        return db.select().from(workflowInstances).where(and(...conditions)).orderBy(desc(workflowInstances.createdAt)).limit(input?.limit || 50);
      }
      return db.select().from(workflowInstances).orderBy(desc(workflowInstances.createdAt)).limit(input?.limit || 50);
    }),

  // State machine
  getAllowedTransitions: publicQuery
    .input(z.object({ status: z.enum(["pending", "running", "paused", "completed", "failed", "cancelled", "timed_out"]) }))
    .query(async ({ input }) => workflowStateMachine.getAllowedTransitions(input.status)),

  // Monitoring
  getStats: publicQuery.query(async () => workflowMonitor.getStats()),

  getRunningInstances: publicQuery.query(async () => workflowMonitor.getRunningInstances()),
});
