import { relations } from "drizzle-orm";
import {
  users,
  conversations,
  messages,
  accountingOperations,
  operationItems,
  accountingEntities,
  auditLogs,
  agents,
  workflows,
  workflowInstances,
  tasks,
  schedules,
  notifications,
  approvalRequests,
  rules,
  stateSnapshots,
  eventLog,
  systemMetrics,
  recoveryLogs,
  executionHistory,
  backgroundJobs,
} from "./schema";

// ============================================================
// PHASE 5: Agent & Workflow Engine Relations
// ============================================================

// Agents relation (self-contained)
export const agentsRelations = relations(agents, ({ many }) => ({
  tasks: many(tasks),
  notifications: many(notifications),
  metrics: many(systemMetrics),
}));

// Workflows to Instances (one-to-many)
export const workflowsRelations = relations(workflows, ({ many }) => ({
  instances: many(workflowInstances),
}));

// Workflow Instances to Tasks (one-to-many)
export const workflowInstancesRelations = relations(workflowInstances, ({ one, many }) => ({
  workflow: one(workflows, {
    fields: [workflowInstances.workflowId],
    references: [workflows.id],
  }),
  agent: one(agents, {
    fields: [workflowInstances.agentId],
    references: [agents.id],
  }),
  tasks: many(tasks),
  notifications: many(notifications),
}));

// Tasks relations
export const tasksRelations = relations(tasks, ({ one }) => ({
  agent: one(agents, {
    fields: [tasks.agentId],
    references: [agents.id],
  }),
  workflowInstance: one(workflowInstances, {
    fields: [tasks.workflowInstanceId],
    references: [workflowInstances.id],
  }),
}));

// Schedules to Workflows
export const schedulesRelations = relations(schedules, ({ one }) => ({
  workflow: one(workflows, {
    fields: [schedules.workflowId],
    references: [workflows.id],
  }),
}));

// Notifications relations
export const notificationsRelations = relations(notifications, ({ one }) => ({
  agent: one(agents, {
    fields: [notifications.agentId],
    references: [agents.id],
  }),
  task: one(tasks, {
    fields: [notifications.taskId],
    references: [tasks.id],
  }),
}));

// Approval Requests relations
export const approvalRequestsRelations = relations(approvalRequests, ({}) => ({}));

// Rules relations
export const rulesRelations = relations(rules, ({}) => ({}));

// State Snapshots relations
export const stateSnapshotsRelations = relations(stateSnapshots, ({}) => ({}));

// Event Log relations
export const eventLogRelations = relations(eventLog, ({}) => ({}));

// System Metrics relations
export const systemMetricsRelations = relations(systemMetrics, ({}) => ({}));

// Recovery Logs relations
export const recoveryLogsRelations = relations(recoveryLogs, ({}) => ({}));

// Execution History relations
export const executionHistoryRelations = relations(executionHistory, ({}) => ({}));

// Background Jobs relations
export const backgroundJobsRelations = relations(backgroundJobs, ({}) => ({}));
