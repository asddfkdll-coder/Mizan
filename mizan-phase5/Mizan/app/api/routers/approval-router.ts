// ============================================================
// Phase 5: Approval Router
// ============================================================

import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { approvalEngine, approvalPolicies } from "../core/approval";
import { getDb } from "../queries/connection";
import { approvalRequests } from "../../db/schema";
import { eq, and, desc } from "drizzle-orm";

export const approvalRouter = createRouter({
  create: publicQuery
    .input(z.object({
      title: z.string().min(1).max(500),
      description: z.string().optional(),
      requestType: z.enum(["accounting_operation", "workflow_execution", "schedule_change", "rule_override", "budget_exceeded", "custom"]),
      priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
      requesterId: z.number().int().positive(),
      approverId: z.number().int().positive().optional(),
      workflowInstanceId: z.number().int().positive().optional(),
      taskId: z.number().int().positive().optional(),
      operationId: z.number().int().positive().optional(),
      requestedData: z.record(z.unknown()).optional(),
      dueDate: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const requestId = await approvalEngine.createRequest({
        ...input,
        dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
      });
      return approvalEngine.getRequest(requestId);
    }),

  getById: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => approvalEngine.getRequest(input.id)),

  list: publicQuery
    .input(z.object({
      status: z.enum(["pending", "approved", "rejected", "escalated", "expired", "cancelled"]).optional(),
      requesterId: z.number().int().positive().optional(),
      approverId: z.number().int().positive().optional(),
      type: z.enum(["accounting_operation", "workflow_execution", "schedule_change", "rule_override", "budget_exceeded", "custom"]).optional(),
      pendingForApprover: z.number().int().positive().optional(),
      limit: z.number().int().default(50),
      offset: z.number().int().default(0),
    }).optional())
    .query(async ({ input }) => approvalEngine.listRequests(input, input?.limit, input?.offset)),

  approve: publicQuery
    .input(z.object({
      id: z.number().int().positive(),
      approverId: z.number().int().positive(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const success = await approvalEngine.approve(input.id, input.approverId, input.notes);
      return { success };
    }),

  reject: publicQuery
    .input(z.object({
      id: z.number().int().positive(),
      approverId: z.number().int().positive(),
      reason: z.string().min(1),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const success = await approvalEngine.reject(input.id, input.approverId, input.reason, input.notes);
      return { success };
    }),

  escalate: publicQuery
    .input(z.object({
      id: z.number().int().positive(),
      escalateTo: z.number().int().positive().optional(),
    }))
    .mutation(async ({ input }) => {
      const success = await approvalEngine.escalate(input.id, input.escalateTo);
      return { success };
    }),

  cancel: publicQuery
    .input(z.object({ id: z.number().int().positive(), requesterId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const success = await approvalEngine.cancelRequest(input.id, input.requesterId);
      return { success };
    }),

  getStats: publicQuery.query(async () => approvalEngine.getStats()),

  // Policies
  checkPolicy: publicQuery
    .input(z.object({ request: z.record(z.unknown()) }))
    .query(async ({ input }) => approvalPolicies.evaluate(input.request)),
});
