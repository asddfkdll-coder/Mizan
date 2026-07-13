import { authRouter } from "./auth-router";
import { createRouter, publicQuery } from "./middleware";
import { conversationRouter } from "./routers/conversation-router";
import { messageRouter } from "./routers/message-router";
import { accountingRouter } from "./routers/accounting-router";
import { entityRouter } from "./routers/entity-router";
import { accountingEngineRouter } from "./routers/accounting-engine-router";

// Phase 5: Autonomous AI Agent & Workflow Engine Routers
import { agentRouter } from "./routers/agent-router";
import { workflowRouter } from "./routers/workflow-router";
import { taskRouter } from "./routers/task-router";
import { scheduleRouter } from "./routers/schedule-router";
import { notificationRouter } from "./routers/notification-router";
import { approvalRouter } from "./routers/approval-router";
import { rulesRouter } from "./routers/rules-router";
import { monitoringRouter } from "./routers/monitoring-router";
import { recoveryRouter } from "./routers/recovery-router";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  auth: authRouter,
  conversation: conversationRouter,
  message: messageRouter,
  accounting: accountingRouter,
  accountingEngine: accountingEngineRouter,
  entity: entityRouter,

  // Phase 5 Routers
  agent: agentRouter,
  workflow: workflowRouter,
  task: taskRouter,
  schedule: scheduleRouter,
  notification: notificationRouter,
  approval: approvalRouter,
  rules: rulesRouter,
  monitoring: monitoringRouter,
  recovery: recoveryRouter,
});

export type AppRouter = typeof appRouter;
