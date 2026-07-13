// ============================================================
// Module 8: Rules Engine
// ============================================================
// Business Rules, Accounting Rules, Validation Rules,
// Execution Rules, Scheduling Rules, Permission Rules,
// Custom Rules, Versioning, Rule Evaluation

import { getDb } from "../../queries/connection";
import { rules } from "../../../db/schema";
import { eq, and, desc } from "drizzle-orm";

// ============================================================
// TYPES
// ============================================================
export type RuleType = "business" | "accounting" | "validation" | "execution" | "scheduling" | "permission" | "custom";
export type RuleStatus = "active" | "inactive" | "draft" | "deprecated";
export type ViolationAction = "block" | "warn" | "log" | "notify" | "escalate";

export interface RuleCondition {
  field: string;
  operator: "eq" | "ne" | "gt" | "lt" | "gte" | "lte" | "in" | "contains" | "exists" | "regex";
  value: unknown;
}

export interface RuleAction {
  type: string;
  params: Record<string, unknown>;
}

export interface CreateRuleInput {
  name: string;
  description?: string;
  ruleType: RuleType;
  priority?: number;
  condition: RuleCondition | RuleCondition[];
  action: RuleAction | RuleAction[];
  onViolation?: ViolationAction;
  effectiveFrom?: Date;
  effectiveTo?: Date;
  appliesTo?: string[];
  tags?: string[];
  createdBy?: number;
}

export interface EvaluationContext {
  entityType: string;
  entityId?: number;
  data: Record<string, unknown>;
  userId?: number;
  timestamp: Date;
}

export interface EvaluationResult {
  ruleId: number;
  ruleName: string;
  matched: boolean;
  action: RuleAction | null;
  violationAction?: ViolationAction;
  message?: string;
}

// ============================================================
// RULES ENGINE
// ============================================================
export class RulesEngine {
  async createRule(input: CreateRuleInput): Promise<number> {
    const db = getDb();

    const result = await db.insert(rules).values({
      name: input.name,
      description: input.description,
      ruleType: input.ruleType,
      priority: input.priority || 100,
      condition: Array.isArray(input.condition) ? input.condition : [input.condition],
      action: Array.isArray(input.action) ? input.action : [input.action],
      onViolation: input.onViolation || "warn",
      effectiveFrom: input.effectiveFrom,
      effectiveTo: input.effectiveTo,
      appliesTo: input.appliesTo || [],
      tags: input.tags || [],
      createdBy: input.createdBy,
      status: "active",
    });

    return Number(result[0].insertId);
  }

  async evaluateRules(context: EvaluationContext, ruleType?: RuleType): Promise<EvaluationResult[]> {
    const db = getDb();
    const now = new Date();

    const conditions = [eq(rules.status, "active")];
    if (ruleType) conditions.push(eq(rules.ruleType, ruleType));

    const activeRules = await db.select().from(rules)
      .where(and(...conditions))
      .orderBy(rules.priority);

    const results: EvaluationResult[] = [];

    for (const rule of activeRules) {
      // Check effective period
      if (rule.effectiveFrom && now < rule.effectiveFrom) continue;
      if (rule.effectiveTo && now > rule.effectiveTo) continue;

      // Check applies to
      const appliesTo = (rule.appliesTo as string[]) || [];
      if (appliesTo.length > 0 && !appliesTo.includes(context.entityType)) continue;

      // Evaluate conditions
      const ruleConditions = (rule.condition as RuleCondition[]) || [];
      const matched = this.evaluateConditions(ruleConditions, context.data);

      results.push({
        ruleId: rule.id,
        ruleName: rule.name,
        matched,
        action: matched ? (rule.action as RuleAction[])[0] || null : null,
        violationAction: matched ? rule.onViolation as ViolationAction : undefined,
        message: matched ? `Rule "${rule.name}" matched` : undefined,
      });

      // Increment execution count
      await db.update(rules)
        .set({ executionCount: Number(rule.executionCount) + 1, updatedAt: new Date() })
        .where(eq(rules.id, rule.id));

      // If matched and action is block, stop evaluation
      if (matched && rule.onViolation === "block") break;
    }

    return results;
  }

  async evaluateSingleRule(ruleId: number, context: EvaluationContext): Promise<EvaluationResult | null> {
    const db = getDb();
    const rule = await db.select().from(rules).where(eq(rules.id, ruleId)).limit(1);
    if (!rule[0] || rule[0].status !== "active") return null;

    const ruleConditions = (rule[0].condition as RuleCondition[]) || [];
    const matched = this.evaluateConditions(ruleConditions, context.data);

    await db.update(rules)
      .set({ executionCount: Number(rule[0].executionCount) + 1, updatedAt: new Date() })
      .where(eq(rules.id, ruleId));

    return {
      ruleId: rule[0].id,
      ruleName: rule[0].name,
      matched,
      action: matched ? (rule[0].action as RuleAction[])[0] || null : null,
      violationAction: matched ? rule[0].onViolation as ViolationAction : undefined,
    };
  }

  private evaluateConditions(conditions: RuleCondition[], data: Record<string, unknown>): boolean {
    return conditions.every((condition) => this.evaluateCondition(condition, data));
  }

  private evaluateCondition(condition: RuleCondition, data: Record<string, unknown>): boolean {
    const fieldValue = this.getNestedValue(data, condition.field);

    switch (condition.operator) {
      case "eq": return fieldValue === condition.value;
      case "ne": return fieldValue !== condition.value;
      case "gt": return Number(fieldValue) > Number(condition.value);
      case "lt": return Number(fieldValue) < Number(condition.value);
      case "gte": return Number(fieldValue) >= Number(condition.value);
      case "lte": return Number(fieldValue) <= Number(condition.value);
      case "in": return Array.isArray(condition.value) && condition.value.includes(fieldValue);
      case "contains": return String(fieldValue).includes(String(condition.value));
      case "exists": return fieldValue !== undefined && fieldValue !== null;
      case "regex": {
        try {
          const regex = new RegExp(String(condition.value));
          return regex.test(String(fieldValue));
        } catch {
          return false;
        }
      }
      default: return false;
    }
  }

  private getNestedValue(obj: Record<string, unknown>, path: string): unknown {
    return path.split(".").reduce<unknown>((current, key) => {
      if (current && typeof current === "object") {
        return (current as Record<string, unknown>)[key];
      }
      return undefined;
    }, obj);
  }

  async getRule(ruleId: number) {
    const db = getDb();
    const result = await db.select().from(rules).where(eq(rules.id, ruleId)).limit(1);
    return result[0] || null;
  }

  async listRules(filters?: { type?: RuleType; status?: RuleStatus; search?: string }) {
    const db = getDb();
    const conditions = [];
    if (filters?.type) conditions.push(eq(rules.ruleType, filters.type));
    if (filters?.status) conditions.push(eq(rules.status, filters.status));

    if (conditions.length > 0) {
      return db.select().from(rules).where(and(...conditions)).orderBy(desc(rules.createdAt));
    }
    return db.select().from(rules).orderBy(desc(rules.createdAt));
  }

  async activateRule(ruleId: number): Promise<void> {
    const db = getDb();
    await db.update(rules).set({ status: "active", updatedAt: new Date() }).where(eq(rules.id, ruleId));
  }

  async deactivateRule(ruleId: number): Promise<void> {
    const db = getDb();
    await db.update(rules).set({ status: "inactive", updatedAt: new Date() }).where(eq(rules.id, ruleId));
  }

  async deprecateRule(ruleId: number): Promise<void> {
    const db = getDb();
    await db.update(rules).set({ status: "deprecated", updatedAt: new Date() }).where(eq(rules.id, ruleId));
  }

  async cloneRule(ruleId: number, newName?: string, createdBy?: number): Promise<number> {
    const rule = await this.getRule(ruleId);
    if (!rule) throw new Error("Rule not found");

    return this.createRule({
      name: newName || `${rule.name} (Copy)`,
      description: rule.description || undefined,
      ruleType: rule.ruleType as RuleType,
      priority: Number(rule.priority),
      condition: rule.condition as RuleCondition[],
      action: rule.action as RuleAction[],
      onViolation: rule.onViolation as ViolationAction,
      appliesTo: (rule.appliesTo as string[]) || undefined,
      tags: (rule.tags as string[]) || undefined,
      createdBy,
    });
  }

  async getStats() {
    const db = getDb();
    const all = await db.select().from(rules);

    return {
      total: all.length,
      active: all.filter((r) => r.status === "active").length,
      inactive: all.filter((r) => r.status === "inactive").length,
      draft: all.filter((r) => r.status === "draft").length,
      deprecated: all.filter((r) => r.status === "deprecated").length,
      byType: all.reduce((acc, r) => {
        acc[r.ruleType] = (acc[r.ruleType] || 0) + 1;
        return acc;
      }, {} as Record<string, number>),
      totalExecutions: all.reduce((sum, r) => sum + Number(r.executionCount), 0),
      totalViolations: all.reduce((sum, r) => sum + Number(r.violationCount), 0),
    };
  }
}

export const rulesEngine = new RulesEngine();
