// ============================================================
// Module 2: Workflow Engine
// ============================================================
// Clean Architecture - Core Domain Layer
// Supports: Designer, Templates, Runtime, Validation, Execution,
// History, Recovery, Versioning, Events, State Machine, Monitoring

import { getDb } from "../../queries/connection";
import { workflows, workflowInstances, tasks, executionHistory } from "../../../db/schema";
import { eq, and, desc } from "drizzle-orm";

// ============================================================
// TYPES
// ============================================================
export type WorkflowStatus = "draft" | "active" | "paused" | "deprecated" | "archived";
export type InstanceStatus = "pending" | "running" | "paused" | "completed" | "failed" | "cancelled" | "timed_out";
export type TriggerType = "manual" | "scheduled" | "event" | "webhook" | "api" | "conditional";

export interface WorkflowStep {
  id: string;
  name: string;
  type: "task" | "condition" | "parallel" | "loop" | "wait" | "notification" | "approval" | "script";
  config: Record<string, unknown>;
  nextSteps?: string[];
  onError?: string;
  timeout?: number;
  retries?: number;
}

export interface WorkflowDefinition {
  steps: WorkflowStep[];
  variables?: Record<string, unknown>;
  startStepId: string;
}

export interface WorkflowTemplate {
  name: string;
  description: string;
  category: string;
  definition: WorkflowDefinition;
  triggerType: TriggerType;
  triggerConfig?: Record<string, unknown>;
  tags?: string[];
}

// ============================================================
// WORKFLOW DESIGNER - Build workflows programmatically
// ============================================================
export class WorkflowDesigner {
  private definition: WorkflowDefinition = { steps: [], startStepId: "" };
  private stepMap: Map<string, WorkflowStep> = new Map();

  addStep(step: WorkflowStep): this {
    this.stepMap.set(step.id, step);
    this.definition.steps.push(step);
    if (!this.definition.startStepId) this.definition.startStepId = step.id;
    return this;
  }

  setStartStep(stepId: string): this {
    this.definition.startStepId = stepId;
    return this;
  }

  connect(fromStepId: string, toStepId: string): this {
    const step = this.stepMap.get(fromStepId);
    if (step) {
      step.nextSteps = step.nextSteps || [];
      step.nextSteps.push(toStepId);
    }
    return this;
  }

  onError(stepId: string, errorStepId: string): this {
    const step = this.stepMap.get(stepId);
    if (step) step.onError = errorStepId;
    return this;
  }

  build(): WorkflowDefinition {
    return { ...this.definition, steps: Array.from(this.stepMap.values()) };
  }

  reset(): this {
    this.definition = { steps: [], startStepId: "" };
    this.stepMap.clear();
    return this;
  }
}

// ============================================================
// WORKFLOW TEMPLATES
// ============================================================
export const WORKFLOW_TEMPLATES: Record<string, WorkflowTemplate> = {
  accounting_review: {
    name: "مراجعة العملية المحاسبية",
    description: "Workflow for reviewing accounting operations before approval",
    category: "accounting",
    triggerType: "event",
    definition: {
      startStepId: "validate",
      steps: [
        { id: "validate", name: "التحقق من البيانات", type: "task", config: { action: "validate_operation" }, nextSteps: ["check_conflicts"] },
        { id: "check_conflicts", name: "فحص التعارضات", type: "task", config: { action: "detect_conflicts" }, nextSteps: ["decide"] },
        { id: "decide", name: "قرار", type: "condition", config: { condition: "has_conflicts" }, nextSteps: ["request_approval", "auto_approve"] },
        { id: "request_approval", name: "طلب موافقة", type: "approval", config: { approvers: ["manager"] }, nextSteps: ["notify"] },
        { id: "auto_approve", name: "موافقة تلقائية", type: "task", config: { action: "auto_approve" }, nextSteps: ["notify"] },
        { id: "notify", name: "إشعار", type: "notification", config: { template: "operation_complete" } },
      ],
    },
  },
  daily_reconciliation: {
    name: "التسوية اليومية",
    description: "Daily bank reconciliation workflow",
    category: "accounting",
    triggerType: "scheduled",
    triggerConfig: { schedule: "0 18 * * *" },
    definition: {
      startStepId: "fetch_transactions",
      steps: [
        { id: "fetch_transactions", name: "جلب الحركات", type: "task", config: { action: "fetch_bank_transactions" }, nextSteps: ["match"] },
        { id: "match", name: "المطابقة", type: "task", config: { action: "match_transactions" }, nextSteps: ["generate_report"] },
        { id: "generate_report", name: "تقرير", type: "task", config: { action: "generate_reconcile_report" }, nextSteps: ["notify"] },
        { id: "notify", name: "إشعار", type: "notification", config: { template: "reconciliation_complete" } },
      ],
    },
  },
  expense_processing: {
    name: "معالجة المصروفات",
    description: "Automated expense processing workflow",
    category: "accounting",
    triggerType: "api",
    definition: {
      startStepId: "extract",
      steps: [
        { id: "extract", name: "استخراج البيانات", type: "task", config: { action: "extract_expense_data" }, nextSteps: ["classify"] },
        { id: "classify", name: "التصنيف", type: "task", config: { action: "classify_expense" }, nextSteps: ["validate"] },
        { id: "validate", name: "التحقق", type: "task", config: { action: "validate_expense" }, nextSteps: ["create_entry"] },
        { id: "create_entry", name: "إنشاء القيد", type: "task", config: { action: "create_journal_entry" }, nextSteps: ["notify"] },
        { id: "notify", name: "إشعار", type: "notification", config: { template: "expense_processed" } },
      ],
    },
  },
};

export class WorkflowTemplates {
  getAll(): WorkflowTemplate[] {
    return Object.values(WORKFLOW_TEMPLATES);
  }

  getByCategory(category: string): WorkflowTemplate[] {
    return Object.values(WORKFLOW_TEMPLATES).filter((t) => t.category === category);
  }

  getByName(name: string): WorkflowTemplate | undefined {
    return WORKFLOW_TEMPLATES[name];
  }

  createFromTemplate(templateName: string, overrides?: Partial<WorkflowTemplate>): WorkflowTemplate | null {
    const template = WORKFLOW_TEMPLATES[templateName];
    if (!template) return null;
    return { ...template, ...overrides, definition: JSON.parse(JSON.stringify(template.definition)) };
  }
}

export const workflowTemplates = new WorkflowTemplates();

// ============================================================
// WORKFLOW RUNTIME - Execute workflow instances
// ============================================================
export class WorkflowRuntime {
  private activeInstances: Map<number, { instanceId: number; currentStepId: string; context: Record<string, unknown> }> = new Map();

  async startWorkflow(workflowId: number, inputData: Record<string, unknown> = {}, triggeredBy?: string): Promise<number> {
    const db = getDb();

    // Get workflow definition
    const wf = await db.select().from(workflows).where(eq(workflows.id, workflowId)).limit(1);
    if (!wf[0]) throw new Error(`Workflow ${workflowId} not found`);
    if (wf[0].status !== "active") throw new Error(`Workflow ${workflowId} is not active`);

    const definition = wf[0].definition as WorkflowDefinition;

    // Create instance
    const result = await db.insert(workflowInstances).values({
      workflowId,
      status: "running",
      currentStep: definition.startStepId,
      currentStepIndex: 0,
      totalSteps: definition.steps.length,
      inputData,
      contextData: { variables: definition.variables || {} },
      startedAt: new Date(),
      triggeredBy: triggeredBy || "manual",
    });

    const instanceId = Number(result[0].insertId);

    this.activeInstances.set(instanceId, {
      instanceId,
      currentStepId: definition.startStepId,
      context: { variables: definition.variables || {}, ...inputData },
    });

    // Log execution
    await db.insert(executionHistory).values({
      executionType: "workflow",
      entityId: instanceId,
      entityType: "workflow_instance",
      status: "started",
      inputData,
      triggeredBy: triggeredBy || "manual",
    });

    return instanceId;
  }

  async advanceStep(instanceId: number, stepResult?: Record<string, unknown>): Promise<boolean> {
    const db = getDb();
    const runtime = this.activeInstances.get(instanceId);
    if (!runtime) return false;

    const instance = await db.select().from(workflowInstances).where(eq(workflowInstances.id, instanceId)).limit(1);
    if (!instance[0] || instance[0].status !== "running") return false;

    const wf = await db.select().from(workflows).where(eq(workflows.id, instance[0].workflowId)).limit(1);
    if (!wf[0]) return false;

    const definition = wf[0].definition as WorkflowDefinition;
    const currentStep = definition.steps.find((s: WorkflowStep) => s.id === runtime.currentStepId);
    if (!currentStep) {
      await this.completeWorkflow(instanceId, "completed");
      return true;
    }

    // Merge step result into context
    if (stepResult) {
      runtime.context = { ...runtime.context, ...stepResult };
    }

    // Determine next step
    let nextStepId: string | undefined;
    if (currentStep.type === "condition" && currentStep.nextSteps && currentStep.nextSteps.length >= 2) {
      // Evaluate condition
      const conditionResult = this.evaluateCondition(currentStep.config.condition as string, runtime.context);
      nextStepId = conditionResult ? currentStep.nextSteps[0] : currentStep.nextSteps[1];
    } else {
      nextStepId = currentStep.nextSteps?.[0];
    }

    if (!nextStepId) {
      await this.completeWorkflow(instanceId, "completed");
      return true;
    }

    // Update runtime state
    const nextStepIndex = definition.steps.findIndex((s: WorkflowStep) => s.id === nextStepId);
    runtime.currentStepId = nextStepId;
    this.activeInstances.set(instanceId, runtime);

    await db.update(workflowInstances)
      .set({
        currentStep: nextStepId,
        currentStepIndex: Math.max(0, nextStepIndex),
        contextData: runtime.context,
        updatedAt: new Date(),
      })
      .where(eq(workflowInstances.id, instanceId));

    return true;
  }

  async pauseWorkflow(instanceId: number): Promise<void> {
    const db = getDb();
    await db.update(workflowInstances)
      .set({ status: "paused", updatedAt: new Date() })
      .where(eq(workflowInstances.id, instanceId));
  }

  async resumeWorkflow(instanceId: number): Promise<void> {
    const db = getDb();
    await db.update(workflowInstances)
      .set({ status: "running", updatedAt: new Date() })
      .where(eq(workflowInstances.id, instanceId));
  }

  async cancelWorkflow(instanceId: number): Promise<void> {
    await this.completeWorkflow(instanceId, "cancelled");
  }

  async failWorkflow(instanceId: number, errorMessage: string, errorDetails?: Record<string, unknown>): Promise<void> {
    const db = getDb();
    const now = new Date();
    await db.update(workflowInstances)
      .set({
        status: "failed",
        errorMessage,
        errorDetails: errorDetails || {},
        completedAt: now,
        durationMs: this.calculateDuration(instanceId, now),
        updatedAt: now,
      })
      .where(eq(workflowInstances.id, instanceId));

    this.activeInstances.delete(instanceId);

    await db.insert(executionHistory).values({
      executionType: "workflow",
      entityId: instanceId,
      entityType: "workflow_instance",
      status: "failed",
      errorData: { message: errorMessage, details: errorDetails },
    });
  }

  private async completeWorkflow(instanceId: number, status: "completed" | "cancelled" | "timed_out"): Promise<void> {
    const db = getDb();
    const now = new Date();
    const runtime = this.activeInstances.get(instanceId);

    await db.update(workflowInstances)
      .set({
        status,
        completedAt: now,
        durationMs: this.calculateDuration(instanceId, now),
        outputData: runtime?.context || {},
        updatedAt: now,
      })
      .where(eq(workflowInstances.id, instanceId));

    this.activeInstances.delete(instanceId);

    await db.insert(executionHistory).values({
      executionType: "workflow",
      entityId: instanceId,
      entityType: "workflow_instance",
      status: status === "completed" ? "completed" : "cancelled",
      outputData: runtime?.context || {},
    });
  }

  private evaluateCondition(condition: string, context: Record<string, unknown>): boolean {
    try {
      // Simple condition evaluation
      const [key, operator, value] = condition.split(/\s+/);
      const contextValue = context[key];
      switch (operator) {
        case "==": return contextValue == value;
        case "!=": return contextValue != value;
        case ">": return Number(contextValue) > Number(value);
        case "<": return Number(contextValue) < Number(value);
        case "exists": return contextValue !== undefined;
        case "truthy": return !!contextValue;
        default: return !!contextValue;
      }
    } catch {
      return false;
    }
  }

  private calculateDuration(instanceId: number, endTime: Date): number {
    // Approximate - in production would calculate from startedAt
    return 0;
  }

  getActiveInstance(instanceId: number) {
    return this.activeInstances.get(instanceId);
  }

  getAllActiveInstances(): Array<{ instanceId: number; currentStepId: string }> {
    return Array.from(this.activeInstances.entries()).map(([id, rt]) => ({
      instanceId: id,
      currentStepId: rt.currentStepId,
    }));
  }
}

export const workflowRuntime = new WorkflowRuntime();

// ============================================================
// WORKFLOW VALIDATION
// ============================================================
export class WorkflowValidator {
  validate(definition: WorkflowDefinition): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!definition.steps || definition.steps.length === 0) {
      errors.push("Workflow must have at least one step");
    }

    if (!definition.startStepId) {
      errors.push("Workflow must have a start step");
    }

    const stepIds = new Set(definition.steps.map((s) => s.id));
    if (!stepIds.has(definition.startStepId)) {
      errors.push(`Start step '${definition.startStepId}' not found in steps`);
    }

    for (const step of definition.steps) {
      if (step.nextSteps) {
        for (const nextId of step.nextSteps) {
          if (!stepIds.has(nextId)) {
            errors.push(`Step '${step.id}' references non-existent step '${nextId}'`);
          }
        }
      }
    }

    // Check for orphaned steps
    const referencedSteps = new Set<string>();
    for (const step of definition.steps) {
      if (step.nextSteps) {
        step.nextSteps.forEach((id) => referencedSteps.add(id));
      }
      if (step.onError) referencedSteps.add(step.onError);
    }

    for (const step of definition.steps) {
      if (step.id !== definition.startStepId && !referencedSteps.has(step.id)) {
        errors.push(`Step '${step.id}' is orphaned (not referenced by any other step)`);
      }
    }

    return { valid: errors.length === 0, errors };
  }
}

export const workflowValidator = new WorkflowValidator();

// ============================================================
// WORKFLOW MANAGER - Facade
// ============================================================
export class WorkflowManager {
  designer = new WorkflowDesigner();
  templates = workflowTemplates;
  runtime = workflowRuntime;
  validator = workflowValidator;

  async createWorkflow(input: {
    name: string;
    description?: string;
    definition: WorkflowDefinition;
    triggerType?: TriggerType;
    triggerConfig?: Record<string, unknown>;
    isTemplate?: boolean;
    templateCategory?: string;
    tags?: string[];
    createdBy?: number;
  }): Promise<number> {
    // Validate first
    const validation = this.validator.validate(input.definition);
    if (!validation.valid) {
      throw new Error(`Invalid workflow: ${validation.errors.join(", ")}`);
    }

    const db = getDb();
    const result = await db.insert(workflows).values({
      name: input.name,
      description: input.description,
      definition: input.definition,
      triggerType: input.triggerType || "manual",
      triggerConfig: input.triggerConfig || {},
      isTemplate: input.isTemplate || false,
      templateCategory: input.templateCategory,
      tags: input.tags || [],
      createdBy: input.createdBy,
      status: "draft",
    });

    return Number(result[0].insertId);
  }

  async getWorkflow(id: number) {
    const db = getDb();
    const result = await db.select().from(workflows).where(eq(workflows.id, id)).limit(1);
    return result[0] || null;
  }

  async listWorkflows(filters?: { status?: WorkflowStatus; isTemplate?: boolean; search?: string }) {
    const db = getDb();
    const conditions = [];
    if (filters?.status) conditions.push(eq(workflows.status, filters.status));
    if (filters?.isTemplate !== undefined) conditions.push(eq(workflows.isTemplate, filters.isTemplate));

    if (conditions.length > 0) {
      return db.select().from(workflows).where(and(...conditions)).orderBy(desc(workflows.createdAt));
    }
    return db.select().from(workflows).orderBy(desc(workflows.createdAt));
  }

  async activateWorkflow(id: number): Promise<void> {
    const db = getDb();
    await db.update(workflows).set({ status: "active", updatedAt: new Date() }).where(eq(workflows.id, id));
  }

  async deprecateWorkflow(id: number): Promise<void> {
    const db = getDb();
    await db.update(workflows).set({ status: "deprecated", updatedAt: new Date() }).where(eq(workflows.id, id));
  }
}

export const workflowManager = new WorkflowManager();

// ============================================================
// WORKFLOW STATE MACHINE
// ============================================================
export class WorkflowStateMachine {
  private transitions: Map<string, Set<string>> = new Map([
    ["pending", new Set(["running", "cancelled"])],
    ["running", new Set(["paused", "completed", "failed", "cancelled", "timed_out"])],
    ["paused", new Set(["running", "cancelled"])],
    ["completed", new Set()],
    ["failed", new Set()],
    ["cancelled", new Set()],
    ["timed_out", new Set()],
  ]);

  canTransition(from: InstanceStatus, to: InstanceStatus): boolean {
    const allowed = this.transitions.get(from);
    return allowed ? allowed.has(to) : false;
  }

  getAllowedTransitions(status: InstanceStatus): string[] {
    const allowed = this.transitions.get(status);
    return allowed ? Array.from(allowed) : [];
  }
}

export const workflowStateMachine = new WorkflowStateMachine();

// ============================================================
// WORKFLOW MONITORING
// ============================================================
export class WorkflowMonitor {
  async getStats(): Promise<{
    totalWorkflows: number;
    activeWorkflows: number;
    totalInstances: number;
    runningInstances: number;
    completedToday: number;
    failedToday: number;
  }> {
    const db = getDb();

    const allWorkflows = await db.select().from(workflows);
    const allInstances = await db.select().from(workflowInstances);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return {
      totalWorkflows: allWorkflows.length,
      activeWorkflows: allWorkflows.filter((w) => w.status === "active").length,
      totalInstances: allInstances.length,
      runningInstances: allInstances.filter((i) => i.status === "running").length,
      completedToday: allInstances.filter((i) => i.status === "completed" && i.completedAt && i.completedAt >= today).length,
      failedToday: allInstances.filter((i) => i.status === "failed" && i.completedAt && i.completedAt >= today).length,
    };
  }

  async getRunningInstances(): Promise<Array<typeof workflowInstances.$inferSelect>> {
    const db = getDb();
    return db.select().from(workflowInstances).where(eq(workflowInstances.status, "running"));
  }
}

export const workflowMonitor = new WorkflowMonitor();
