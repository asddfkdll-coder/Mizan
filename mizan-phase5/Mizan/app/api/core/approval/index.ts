// ============================================================
// Module 7: Approval Engine
// ============================================================
// Approval Requests, Pending Actions, Policies, Multi-Step Approval,
// Approval History, Rejection Flow, Escalation Rules

import { getDb } from "../../queries/connection";
import { approvalRequests, accountingOperations, notifications, workflowInstances, tasks } from "../../../db/schema";
import { eq, and, desc, sql, gte } from "drizzle-orm";

// ============================================================
// TYPES
// ============================================================
export type ApprovalStatus = "pending" | "approved" | "rejected" | "escalated" | "expired" | "cancelled";
export type RequestType = "accounting_operation" | "workflow_execution" | "schedule_change" | "rule_override" | "budget_exceeded" | "custom";
export type ApprovalPriority = "low" | "normal" | "high" | "urgent";

export interface ApprovalStep {
  stepNumber: number;
  approverId: number;
  approverRole?: string;
  status: "pending" | "approved" | "rejected" | "skipped";
  decidedAt?: Date;
  notes?: string;
}

export interface EscalationRule {
  timeoutMinutes: number;
  escalateTo: number;
  escalateToRole?: string;
  notifyChannels?: string[];
}

export interface CreateApprovalInput {
  title: string;
  description?: string;
  requestType: RequestType;
  priority?: ApprovalPriority;
  requesterId: number;
  approverId?: number;
  workflowInstanceId?: number;
  taskId?: number;
  operationId?: number;
  requestedData?: Record<string, unknown>;
  approvalChain?: ApprovalStep[];
  escalationRule?: EscalationRule;
  dueDate?: Date;
}

// ============================================================
// APPROVAL ENGINE
// ============================================================
export class ApprovalEngine {
  async createRequest(input: CreateApprovalInput): Promise<number> {
    const db = getDb();

    const totalSteps = input.approvalChain && input.approvalChain.length > 0
      ? input.approvalChain.length
      : 1;

    const result = await db.insert(approvalRequests).values({
      title: input.title,
      description: input.description,
      requestType: input.requestType,
      priority: input.priority || "normal",
      requesterId: input.requesterId,
      approverId: input.approverId,
      currentStep: 1,
      totalSteps,
      workflowInstanceId: input.workflowInstanceId,
      taskId: input.taskId,
      operationId: input.operationId,
      requestedData: input.requestedData || {},
      approvalChain: input.approvalChain || [],
      escalationRule: input.escalationRule || {},
      dueDate: input.dueDate,
    });

    const requestId = Number(result[0].insertId);

    // Notify approver if specified
    if (input.approverId) {
      await db.insert(notifications).values({
        title: `Approval Request: ${input.title}`,
        body: input.description || `Request #${requestId} requires your approval`,
        notificationType: "approval_request",
        priority: (input.priority as "low" | "normal" | "high" | "urgent") || "normal",
        userId: input.approverId,
        approvalRequestId: requestId,
        actionUrl: `/approvals/${requestId}`,
        actionLabel: "Review",
      });
    }

    // Setup escalation if configured
    if (input.escalationRule?.timeoutMinutes) {
      setTimeout(async () => {
        await this.checkEscalation(requestId);
      }, input.escalationRule.timeoutMinutes * 60 * 1000);
    }

    return requestId;
  }

  async approve(requestId: number, approverId: number, notes?: string): Promise<boolean> {
    const db = getDb();
    const request = await db.select().from(approvalRequests).where(eq(approvalRequests.id, requestId)).limit(1);
    if (!request[0]) return false;
    if (request[0].status !== "pending" && request[0].status !== "escalated") return false;

    const r = request[0];

    // Check if approver is authorized
    if (r.approverId && r.approverId !== approverId) {
      // Check if in approval chain
      const chain = (r.approvalChain as ApprovalStep[]) || [];
      const currentStepDef = chain.find((s) => s.stepNumber === r.currentStep);
      if (!currentStepDef || currentStepDef.approverId !== approverId) return false;
    }

    // Update approval chain
    const chain = [...((r.approvalChain as ApprovalStep[]) || [])];
    const stepIndex = chain.findIndex((s) => s.stepNumber === r.currentStep);
    if (stepIndex > -1) {
      chain[stepIndex] = { ...chain[stepIndex], status: "approved", decidedAt: new Date(), notes };
    }

    // Check if more steps remain
    const nextStep = Number(r.currentStep) + 1;
    if (nextStep <= Number(r.totalSteps)) {
      // Advance to next step
      const nextStepDef = chain.find((s) => s.stepNumber === nextStep);
      await db.update(approvalRequests)
        .set({
          currentStep: nextStep,
          approverId: nextStepDef?.approverId || r.approverId,
          approvalChain: chain,
          updatedAt: new Date(),
        })
        .where(eq(approvalRequests.id, requestId));

      // Notify next approver
      if (nextStepDef?.approverId) {
        await db.insert(notifications).values({
          title: `Approval Required: ${r.title}`,
          body: `Step ${nextStep} of ${r.totalSteps} requires your approval`,
          notificationType: "approval_request",
          priority: (r.priority as "low" | "normal" | "high" | "urgent") || "normal",
          userId: nextStepDef.approverId,
          approvalRequestId: requestId,
          actionUrl: `/approvals/${requestId}`,
          actionLabel: "Review",
        });
      }

      return true;
    }

    // Final approval
    const now = new Date();
    await db.update(approvalRequests)
      .set({
        status: "approved",
        approverId,
        approvalChain: chain,
        responseData: { approved: true, notes, approvedAt: now },
        decidedAt: now,
        decisionNotes: notes,
        updatedAt: now,
      })
      .where(eq(approvalRequests.id, requestId));

    // Notify requester
    await db.insert(notifications).values({
      title: `Approved: ${r.title}`,
      body: `Your request #${requestId} has been approved`,
      notificationType: "success",
      priority: "normal",
      userId: r.requesterId,
      approvalRequestId: requestId,
    });

    // Approve linked operation if applicable
    if (r.operationId) {
      await db.update(accountingOperations)
        .set({ status: "approved", reviewedBy: approverId, reviewedAt: now, updatedAt: now })
        .where(eq(accountingOperations.id, r.operationId));
    }

    return true;
  }

  async reject(requestId: number, approverId: number, reason: string, notes?: string): Promise<boolean> {
    const db = getDb();
    const request = await db.select().from(approvalRequests).where(eq(approvalRequests.id, requestId)).limit(1);
    if (!request[0]) return false;
    if (request[0].status !== "pending" && request[0].status !== "escalated") return false;

    const r = request[0];
    const now = new Date();

    // Update approval chain
    const chain = [...((r.approvalChain as ApprovalStep[]) || [])];
    const stepIndex = chain.findIndex((s) => s.stepNumber === r.currentStep);
    if (stepIndex > -1) {
      chain[stepIndex] = { ...chain[stepIndex], status: "rejected", decidedAt: now, notes: reason };
    }

    await db.update(approvalRequests)
      .set({
        status: "rejected",
        approverId,
        approvalChain: chain,
        responseData: { approved: false, reason, rejectedAt: now },
        decidedAt: now,
        decisionNotes: notes,
        rejectionReason: reason,
        updatedAt: now,
      })
      .where(eq(approvalRequests.id, requestId));

    // Notify requester
    await db.insert(notifications).values({
      title: `Rejected: ${r.title}`,
      body: `Your request #${requestId} has been rejected. Reason: ${reason}`,
      notificationType: "error",
      priority: "high",
      userId: r.requesterId,
      approvalRequestId: requestId,
    });

    // Reject linked operation if applicable
    if (r.operationId) {
      await db.update(accountingOperations)
        .set({ status: "rejected", reviewedBy: approverId, reviewedAt: now, updatedAt: now })
        .where(eq(accountingOperations.id, r.operationId));
    }

    return true;
  }

  async escalate(requestId: number, escalateTo?: number): Promise<boolean> {
    const db = getDb();
    const request = await db.select().from(approvalRequests).where(eq(approvalRequests.id, requestId)).limit(1);
    if (!request[0]) return false;

    const r = request[0];
    const rule = (r.escalationRule as EscalationRule) || {};
    const targetApprover = escalateTo || rule.escalateTo;

    if (!targetApprover) return false;

    const now = new Date();
    await db.update(approvalRequests)
      .set({
        status: "escalated",
        approverId: targetApprover,
        escalatedTo: targetApprover,
        escalatedAt: now,
        updatedAt: now,
      })
      .where(eq(approvalRequests.id, requestId));

    // Notify escalated approver
    await db.insert(notifications).values({
      title: `Escalated Approval: ${r.title}`,
      body: `Request #${requestId} has been escalated to you for urgent review`,
      notificationType: "alert",
      priority: "urgent",
      userId: targetApprover,
      approvalRequestId: requestId,
      actionUrl: `/approvals/${requestId}`,
      actionLabel: "Review Urgently",
    });

    return true;
  }

  async cancelRequest(requestId: number, requesterId: number): Promise<boolean> {
    const db = getDb();
    const request = await db.select().from(approvalRequests).where(eq(approvalRequests.id, requestId)).limit(1);
    if (!request[0]) return false;
    if (request[0].requesterId !== requesterId) return false;
    if (request[0].status === "approved" || request[0].status === "rejected") return false;

    await db.update(approvalRequests)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(eq(approvalRequests.id, requestId));

    return true;
  }

  async checkEscalation(requestId: number): Promise<void> {
    const db = getDb();
    const request = await db.select().from(approvalRequests).where(eq(approvalRequests.id, requestId)).limit(1);
    if (!request[0]) return;
    if (request[0].status !== "pending") return;

    await this.escalate(requestId);
  }

  async getRequest(requestId: number) {
    const db = getDb();
    const result = await db.select().from(approvalRequests).where(eq(approvalRequests.id, requestId)).limit(1);
    return result[0] || null;
  }

  async listRequests(filters?: {
    status?: ApprovalStatus;
    requesterId?: number;
    approverId?: number;
    type?: RequestType;
    pendingForApprover?: number;
  }, limit = 50, offset = 0) {
    const db = getDb();
    const conditions = [];

    if (filters?.status) conditions.push(eq(approvalRequests.status, filters.status));
    if (filters?.requesterId) conditions.push(eq(approvalRequests.requesterId, filters.requesterId));
    if (filters?.approverId) conditions.push(eq(approvalRequests.approverId, filters.approverId));
    if (filters?.type) conditions.push(eq(approvalRequests.requestType, filters.type));
    if (filters?.pendingForApprover) {
      conditions.push(
        and(
          eq(approvalRequests.approverId, filters.pendingForApprover),
          sql`${approvalRequests.status} IN ('pending', 'escalated')`
        )
      );
    }

    if (conditions.length > 0) {
      return db.select().from(approvalRequests)
        .where(and(...conditions))
        .orderBy(desc(approvalRequests.createdAt))
        .limit(limit)
        .offset(offset);
    }

    return db.select().from(approvalRequests)
      .orderBy(desc(approvalRequests.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getStats() {
    const db = getDb();
    const all = await db.select().from(approvalRequests);

    return {
      total: all.length,
      pending: all.filter((r) => r.status === "pending").length,
      approved: all.filter((r) => r.status === "approved").length,
      rejected: all.filter((r) => r.status === "rejected").length,
      escalated: all.filter((r) => r.status === "escalated").length,
      expired: all.filter((r) => r.status === "expired").length,
      cancelled: all.filter((r) => r.status === "cancelled").length,
      overdue: all.filter((r) => r.dueDate && r.dueDate < new Date() && r.status === "pending").length,
    };
  }
}

export const approvalEngine = new ApprovalEngine();

// ============================================================
// APPROVAL POLICIES
// ============================================================
export class ApprovalPolicies {
  private policies: Map<string, (request: Record<string, unknown>) => Promise<boolean>> = new Map();

  registerPolicy(name: string, evaluator: (request: Record<string, unknown>) => Promise<boolean>): void {
    this.policies.set(name, evaluator);
  }

  async evaluate(request: Record<string, unknown>): Promise<{ allowed: boolean; violations: string[] }> {
    const violations: string[] = [];
    for (const [name, evaluator] of this.policies) {
      try {
        const allowed = await evaluator(request);
        if (!allowed) violations.push(name);
      } catch {
        violations.push(`${name}: evaluation error`);
      }
    }
    return { allowed: violations.length === 0, violations };
  }
}

export const approvalPolicies = new ApprovalPolicies();
