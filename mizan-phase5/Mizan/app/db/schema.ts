import {
  mysqlTable,
  mysqlEnum,
  serial,
  varchar,
  text,
  timestamp,
  bigint,
  json,
  decimal,
  index,
  boolean,
} from "drizzle-orm/mysql-core";

// ============================================================
// Users table (from auth)
// ============================================================
export const users = mysqlTable("users", {
  id: serial("id").primaryKey(),
  unionId: varchar("unionId", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 320 }),
  avatar: text("avatar"),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
  lastSignInAt: timestamp("lastSignInAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ============================================================
// Conversations table
// ============================================================
export const conversations = mysqlTable(
  "conversations",
  {
    id: serial("id").primaryKey(),
    userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),
    title: varchar("title", { length: 255 }).notNull().default("محادثة جديدة"),
    status: mysqlEnum("status", ["active", "paused", "completed", "archived"])
      .default("active")
      .notNull(),
    languageDetected: varchar("languageDetected", { length: 50 }).default("ar"),
    dialectDetected: varchar("dialectDetected", { length: 50 }),
    confidenceScore: decimal("confidenceScore", { precision: 5, scale: 2 }).default("0.00"),
    contextData: json("contextData"),
    metadata: json("metadata"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("conversations_user_id_idx").on(table.userId),
    index("conversations_status_idx").on(table.status),
  ]
);

export type Conversation = typeof conversations.$inferSelect;
export type InsertConversation = typeof conversations.$inferInsert;

// ============================================================
// Messages table
// ============================================================
export const messages = mysqlTable(
  "messages",
  {
    id: serial("id").primaryKey(),
    conversationId: bigint("conversationId", { mode: "number", unsigned: true }).notNull(),
    role: mysqlEnum("role", ["user", "assistant", "system"]).notNull(),
    content: text("content").notNull(),
    originalText: text("originalText"),
    intent: varchar("intent", { length: 100 }),
    intentConfidence: decimal("intentConfidence", { precision: 5, scale: 2 }).default("0.00"),
    entities: json("entities"),
    extractedData: json("extractedData"),
    missingFields: json("missingFields"),
    clarifyingQuestions: json("clarifyingQuestions"),
    operationId: bigint("operationId", { mode: "number", unsigned: true }),
    status: mysqlEnum("messageStatus", ["sent", "delivered", "read", "processing", "error"])
      .default("sent")
      .notNull(),
    language: varchar("language", { length: 50 }).default("ar"),
    metadata: json("metadata"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("messages_conversation_id_idx").on(table.conversationId),
    index("messages_role_idx").on(table.role),
    index("messages_intent_idx").on(table.intent),
  ]
);

export type Message = typeof messages.$inferSelect;
export type InsertMessage = typeof messages.$inferInsert;

// ============================================================
// Accounting Operations table
// ============================================================
export const accountingOperations = mysqlTable(
  "accounting_operations",
  {
    id: serial("id").primaryKey(),
    conversationId: bigint("conversationId", { mode: "number", unsigned: true }).notNull(),
    messageId: bigint("messageId", { mode: "number", unsigned: true }).notNull(),
    userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),

    operationType: mysqlEnum("operationType", [
      "expense", "revenue", "purchase", "sale", "transfer", "debt", "loan",
      "advance", "salary", "rent", "invoice", "discount", "tax",
      "bank_reconcile", "deposit", "withdrawal", "unknown",
    ]).notNull(),

    status: mysqlEnum("operationStatus", [
      "draft", "pending_info", "ready", "approved", "rejected", "cancelled",
    ]).default("draft").notNull(),

    amount: decimal("amount", { precision: 15, scale: 2 }),
    currency: varchar("currency", { length: 10 }).default("SAR"),
    amountInWords: varchar("amountInWords", { length: 500 }),

    transactionDate: timestamp("transactionDate"),
    accountingPeriod: varchar("accountingPeriod", { length: 50 }),
    fiscalYear: varchar("fiscalYear", { length: 20 }),

    partyType: mysqlEnum("partyType", ["customer", "vendor", "employee", "bank", "cash", "other"]),
    partyName: varchar("partyName", { length: 255 }),
    partyId: bigint("partyId", { mode: "number", unsigned: true }),

    debitAccount: varchar("debitAccount", { length: 255 }),
    creditAccount: varchar("creditAccount", { length: 255 }),
    debitAccountCode: varchar("debitAccountCode", { length: 100 }),
    creditAccountCode: varchar("creditAccountCode", { length: 100 }),

    description: text("description"),
    reference: varchar("reference", { length: 255 }),
    category: varchar("category", { length: 255 }),
    subcategory: varchar("subcategory", { length: 255 }),
    tags: json("tags"),
    taxInfo: json("taxInfo"),
    attachments: json("attachments"),

    rawExtraction: json("rawExtraction"),
    extractionConfidence: decimal("extractionConfidence", { precision: 5, scale: 2 }).default("0.00"),

    missingFields: json("missingFields"),
    missingFieldsResolved: boolean("missingFieldsResolved").default(false),

    reviewedBy: bigint("reviewedBy", { mode: "number", unsigned: true }),
    reviewedAt: timestamp("reviewedAt"),
    approvalNotes: text("approvalNotes"),

    metadata: json("metadata"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("ops_conversation_id_idx").on(table.conversationId),
    index("ops_user_id_idx").on(table.userId),
    index("ops_type_idx").on(table.operationType),
    index("ops_status_idx").on(table.status),
    index("ops_date_idx").on(table.transactionDate),
    index("ops_party_name_idx").on(table.partyName),
  ]
);

export type AccountingOperation = typeof accountingOperations.$inferSelect;
export type InsertAccountingOperation = typeof accountingOperations.$inferInsert;

// ============================================================
// Operation Items table
// ============================================================
export const operationItems = mysqlTable(
  "operation_items",
  {
    id: serial("id").primaryKey(),
    operationId: bigint("operationId", { mode: "number", unsigned: true }).notNull(),
    itemDescription: varchar("itemDescription", { length: 500 }).notNull(),
    quantity: decimal("quantity", { precision: 12, scale: 2 }).default("1"),
    unitPrice: decimal("unitPrice", { precision: 15, scale: 2 }),
    totalAmount: decimal("totalAmount", { precision: 15, scale: 2 }),
    discount: decimal("discount", { precision: 15, scale: 2 }).default("0.00"),
    taxRate: decimal("taxRate", { precision: 5, scale: 2 }).default("0.00"),
    taxAmount: decimal("taxAmount", { precision: 15, scale: 2 }).default("0.00"),
    account: varchar("account", { length: 255 }),
    accountCode: varchar("accountCode", { length: 100 }),
    category: varchar("category", { length: 255 }),
    metadata: json("metadata"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [
    index("items_operation_id_idx").on(table.operationId),
  ]
);

export type OperationItem = typeof operationItems.$inferSelect;
export type InsertOperationItem = typeof operationItems.$inferInsert;

// ============================================================
// Accounting Entities table
// ============================================================
export const accountingEntities = mysqlTable(
  "accounting_entities",
  {
    id: serial("id").primaryKey(),
    userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),
    entityType: mysqlEnum("entityType", [
      "customer", "vendor", "employee", "account", "bank",
      "cash_box", "expense", "revenue", "asset", "liability", "other",
    ]).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    nameAliases: json("nameAliases"),
    code: varchar("code", { length: 100 }),
    phone: varchar("phone", { length: 50 }),
    email: varchar("email", { length: 320 }),
    taxNumber: varchar("taxNumber", { length: 100 }),
    address: text("address"),
    bankAccount: varchar("bankAccount", { length: 100 }),
    bankName: varchar("bankName", { length: 255 }),
    openingBalance: decimal("openingBalance", { precision: 15, scale: 2 }).default("0.00"),
    currentBalance: decimal("currentBalance", { precision: 15, scale: 2 }).default("0.00"),
    isActive: boolean("isActive").default(true),
    metadata: json("metadata"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("entities_user_id_idx").on(table.userId),
    index("entities_type_idx").on(table.entityType),
    index("entities_name_idx").on(table.name),
  ]
);

export type AccountingEntity = typeof accountingEntities.$inferSelect;
export type InsertAccountingEntity = typeof accountingEntities.$inferInsert;

// ============================================================
// Audit Logs table
// ============================================================
export const auditLogs = mysqlTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),
    conversationId: bigint("conversationId", { mode: "number", unsigned: true }),
    messageId: bigint("messageId", { mode: "number", unsigned: true }),
    operationId: bigint("operationId", { mode: "number", unsigned: true }),

    action: mysqlEnum("action", [
      "conversation_created", "message_sent", "message_received",
      "intent_detected", "entities_extracted", "operation_created",
      "operation_updated", "operation_approved", "operation_rejected",
      "clarification_asked", "clarification_answered", "error_occurred",
      "user_login", "user_logout", "system_event",
    ]).notNull(),

    severity: mysqlEnum("severity", ["info", "warning", "error", "critical"])
      .default("info")
      .notNull(),

    details: json("details"),
    ipAddress: varchar("ipAddress", { length: 50 }),
    userAgent: text("userAgent"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [
    index("audit_user_id_idx").on(table.userId),
    index("audit_conversation_id_idx").on(table.conversationId),
    index("audit_action_idx").on(table.action),
    index("audit_created_at_idx").on(table.createdAt),
  ]
);

export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = typeof auditLogs.$inferInsert;

// ============================================================
// NLP Keywords table (for Arabic NLP engine)
// ============================================================
export const nlpKeywords = mysqlTable(
  "nlp_keywords",
  {
    id: serial("id").primaryKey(),
    category: mysqlEnum("category", [
      "operation_type", "account_type", "payment_method",
      "party_type", "action_verb", "quantity_unit",
      "currency", "time_expression", "dialect_variant", "modifier",
    ]).notNull(),

    keyword: varchar("keyword", { length: 255 }).notNull(),
    normalizedForm: varchar("normalizedForm", { length: 255 }).notNull(),
    language: varchar("language", { length: 10 }).default("ar").notNull(),
    dialect: varchar("dialect", { length: 50 }),
    confidence: decimal("confidence", { precision: 5, scale: 2 }).default("1.00"),
    context: json("context"),
    isActive: boolean("isActive").default(true),
    usageCount: bigint("usageCount", { mode: "number", unsigned: true }).default(0),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("nlp_category_idx").on(table.category),
    index("nlp_keyword_idx").on(table.keyword),
    index("nlp_normalized_idx").on(table.normalizedForm),
  ]
);

export type NlpKeyword = typeof nlpKeywords.$inferSelect;
export type InsertNlpKeyword = typeof nlpKeywords.$inferInsert;

// ============================================================
// PHASE 5: AUTONOMOUS AI AGENT & WORKFLOW ENGINE
// ============================================================

// ============================================================
// 1. AI AGENTS table
// ============================================================
export const agents = mysqlTable(
  "agents",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    agentType: mysqlEnum("agentType", [
      "accounting", "workflow", "notification", "approval",
      "scheduler", "monitor", "recovery", "custom",
    ]).notNull(),
    status: mysqlEnum("agentStatus", [
      "idle", "running", "paused", "error", "terminated", "recovering",
    ]).default("idle").notNull(),
    version: varchar("version", { length: 50 }).default("1.0.0"),
    config: json("config").default("{}"),
    capabilities: json("capabilities").default("[]"),
    permissions: json("permissions").default("[]"),
    maxConcurrentTasks: bigint("maxConcurrentTasks", { mode: "number", unsigned: true }).default(5),
    currentTaskCount: bigint("currentTaskCount", { mode: "number", unsigned: true }).default(0),
    totalTasksExecuted: bigint("totalTasksExecuted", { mode: "number", unsigned: true }).default(0),
    totalTasksFailed: bigint("totalTasksFailed", { mode: "number", unsigned: true }).default(0),
    lastHeartbeatAt: timestamp("lastHeartbeatAt"),
    metadata: json("metadata"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("agents_type_idx").on(table.agentType),
    index("agents_status_idx").on(table.status),
    index("agents_name_idx").on(table.name),
  ]
);

export type Agent = typeof agents.$inferSelect;
export type InsertAgent = typeof agents.$inferInsert;

// ============================================================
// 2. WORKFLOWS table
// ============================================================
export const workflows = mysqlTable(
  "workflows",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    version: varchar("version", { length: 50 }).default("1.0.0"),
    status: mysqlEnum("workflowStatus", [
      "draft", "active", "paused", "deprecated", "archived",
    ]).default("draft").notNull(),
    definition: json("definition").notNull(),
    triggerType: mysqlEnum("triggerType", [
      "manual", "scheduled", "event", "webhook", "api", "conditional",
    ]).default("manual").notNull(),
    triggerConfig: json("triggerConfig").default("{}"),
    inputSchema: json("inputSchema").default("{}"),
    outputSchema: json("outputSchema").default("{}"),
    timeout: bigint("timeout", { mode: "number", unsigned: true }).default(300),
    maxRetries: bigint("maxRetries", { mode: "number", unsigned: true }).default(3),
    retryDelay: bigint("retryDelay", { mode: "number", unsigned: true }).default(60),
    concurrency: bigint("concurrency", { mode: "number", unsigned: true }).default(1),
    isTemplate: boolean("isTemplate").default(false),
    templateCategory: varchar("templateCategory", { length: 100 }),
    tags: json("tags").default("[]"),
    metadata: json("metadata"),
    createdBy: bigint("createdBy", { mode: "number", unsigned: true }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("workflows_status_idx").on(table.status),
    index("workflows_trigger_idx").on(table.triggerType),
    index("workflows_template_idx").on(table.isTemplate),
    index("workflows_name_idx").on(table.name),
  ]
);

export type Workflow = typeof workflows.$inferSelect;
export type InsertWorkflow = typeof workflows.$inferInsert;

// ============================================================
// 3. WORKFLOW INSTANCES table
// ============================================================
export const workflowInstances = mysqlTable(
  "workflow_instances",
  {
    id: serial("id").primaryKey(),
    workflowId: bigint("workflowId", { mode: "number", unsigned: true }).notNull(),
    agentId: bigint("agentId", { mode: "number", unsigned: true }),
    status: mysqlEnum("instanceStatus", [
      "pending", "running", "paused", "completed", "failed", "cancelled", "timed_out",
    ]).default("pending").notNull(),
    currentStep: varchar("currentStep", { length: 255 }),
    currentStepIndex: bigint("currentStepIndex", { mode: "number", unsigned: true }).default(0),
    totalSteps: bigint("totalSteps", { mode: "number", unsigned: true }).default(0),
    inputData: json("inputData").default("{}"),
    outputData: json("outputData").default("{}"),
    contextData: json("contextData").default("{}"),
    startedAt: timestamp("startedAt"),
    completedAt: timestamp("completedAt"),
    durationMs: bigint("durationMs", { mode: "number", unsigned: true }),
    retryCount: bigint("retryCount", { mode: "number", unsigned: true }).default(0),
    errorMessage: text("errorMessage"),
    errorDetails: json("errorDetails"),
    triggeredBy: varchar("triggeredBy", { length: 255 }),
    triggeredById: bigint("triggeredById", { mode: "number", unsigned: true }),
    parentInstanceId: bigint("parentInstanceId", { mode: "number", unsigned: true }),
    metadata: json("metadata"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("wi_workflow_id_idx").on(table.workflowId),
    index("wi_agent_id_idx").on(table.agentId),
    index("wi_status_idx").on(table.status),
    index("wi_parent_idx").on(table.parentInstanceId),
    index("wi_created_idx").on(table.createdAt),
  ]
);

export type WorkflowInstance = typeof workflowInstances.$inferSelect;
export type InsertWorkflowInstance = typeof workflowInstances.$inferInsert;

// ============================================================
// 4. TASKS table
// ============================================================
export const tasks = mysqlTable(
  "tasks",
  {
    id: serial("id").primaryKey(),
    title: varchar("title", { length: 500 }).notNull(),
    description: text("description"),
    taskType: mysqlEnum("taskType", [
      "accounting_operation", "workflow_step", "notification", "approval",
      "data_sync", "report_generation", "backup", "cleanup", "custom",
    ]).notNull(),
    status: mysqlEnum("taskStatus", [
      "pending", "queued", "assigned", "running", "paused",
      "completed", "failed", "cancelled", "timed_out", "retrying",
    ]).default("pending").notNull(),
    priority: mysqlEnum("priority", ["critical", "high", "normal", "low"]).default("normal").notNull(),
    agentId: bigint("agentId", { mode: "number", unsigned: true }),
    workflowInstanceId: bigint("workflowInstanceId", { mode: "number", unsigned: true }),
    assignedTo: varchar("assignedTo", { length: 255 }),
    parentTaskId: bigint("parentTaskId", { mode: "number", unsigned: true }),
    dependencies: json("dependencies").default("[]"),
    inputData: json("inputData").default("{}"),
    outputData: json("outputData").default("{}"),
    result: json("result"),
    scheduledAt: timestamp("scheduledAt"),
    startedAt: timestamp("startedAt"),
    completedAt: timestamp("completedAt"),
    dueDate: timestamp("dueDate"),
    timeoutSeconds: bigint("timeoutSeconds", { mode: "number", unsigned: true }).default(300),
    retryCount: bigint("retryCount", { mode: "number", unsigned: true }).default(0),
    maxRetries: bigint("maxRetries", { mode: "number", unsigned: true }).default(3),
    retryDelaySeconds: bigint("retryDelaySeconds", { mode: "number", unsigned: true }).default(60),
    errorMessage: text("errorMessage"),
    errorDetails: json("errorDetails"),
    progress: decimal("progress", { precision: 5, scale: 2 }).default("0.00"),
    tags: json("tags").default("[]"),
    metadata: json("metadata"),
    createdBy: bigint("createdBy", { mode: "number", unsigned: true }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("tasks_status_idx").on(table.status),
    index("tasks_priority_idx").on(table.priority),
    index("tasks_agent_idx").on(table.agentId),
    index("tasks_workflow_idx").on(table.workflowInstanceId),
    index("tasks_parent_idx").on(table.parentTaskId),
    index("tasks_type_idx").on(table.taskType),
    index("tasks_due_date_idx").on(table.dueDate),
    index("tasks_created_idx").on(table.createdAt),
  ]
);

export type Task = typeof tasks.$inferSelect;
export type InsertTask = typeof tasks.$inferInsert;

// ============================================================
// 5. SCHEDULES table
// ============================================================
export const schedules = mysqlTable(
  "schedules",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    scheduleType: mysqlEnum("scheduleType", [
      "daily", "weekly", "monthly", "yearly", "cron", "interval",
      "one_time", "startup", "shutdown", "idle", "conditional",
    ]).notNull(),
    status: mysqlEnum("scheduleStatus", ["active", "paused", "expired", "error"]).default("active").notNull(),
    cronExpression: varchar("cronExpression", { length: 255 }),
    intervalSeconds: bigint("intervalSeconds", { mode: "number", unsigned: true }),
    executeAt: timestamp("executeAt"),
    timezone: varchar("timezone", { length: 100 }).default("Asia/Riyadh"),
    startDate: timestamp("startDate"),
    endDate: timestamp("endDate"),
    workflowId: bigint("workflowId", { mode: "number", unsigned: true }),
    taskTemplate: json("taskTemplate").default("{}"),
    inputData: json("inputData").default("{}"),
    businessHoursOnly: boolean("businessHoursOnly").default(true),
    skipHolidays: boolean("skipHolidays").default(true),
    holidayCalendar: varchar("holidayCalendar", { length: 100 }).default("saudi"),
    lastExecutedAt: timestamp("lastExecutedAt"),
    nextExecutionAt: timestamp("nextExecutionAt"),
    executionCount: bigint("executionCount", { mode: "number", unsigned: true }).default(0),
    maxExecutions: bigint("maxExecutions", { mode: "number", unsigned: true }),
    failureCount: bigint("failureCount", { mode: "number", unsigned: true }).default(0),
    consecutiveFailures: bigint("consecutiveFailures", { mode: "number", unsigned: true }).default(0),
    maxConsecutiveFailures: bigint("maxConsecutiveFailures", { mode: "number", unsigned: true }).default(5),
    isActive: boolean("isActive").default(true),
    metadata: json("metadata"),
    createdBy: bigint("createdBy", { mode: "number", unsigned: true }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("schedules_type_idx").on(table.scheduleType),
    index("schedules_status_idx").on(table.status),
    index("schedules_workflow_idx").on(table.workflowId),
    index("schedules_next_exec_idx").on(table.nextExecutionAt),
    index("schedules_active_idx").on(table.isActive),
  ]
);

export type Schedule = typeof schedules.$inferSelect;
export type InsertSchedule = typeof schedules.$inferInsert;

// ============================================================
// 6. NOTIFICATIONS table
// ============================================================
export const notifications = mysqlTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    title: varchar("title", { length: 500 }).notNull(),
    body: text("body"),
    notificationType: mysqlEnum("notificationType", [
      "info", "success", "warning", "error", "alert",
      "task_completed", "approval_request", "reminder", "system",
    ]).notNull(),
    channel: mysqlEnum("channel", [
      "desktop", "email", "sms", "push", "in_app", "webhook",
    ]).default("in_app").notNull(),
    status: mysqlEnum("notificationStatus", [
      "pending", "sent", "delivered", "read", "failed", "dismissed",
    ]).default("pending").notNull(),
    priority: mysqlEnum("notifPriority", ["low", "normal", "high", "urgent"]).default("normal").notNull(),
    userId: bigint("userId", { mode: "number", unsigned: true }),
    agentId: bigint("agentId", { mode: "number", unsigned: true }),
    taskId: bigint("taskId", { mode: "number", unsigned: true }),
    workflowInstanceId: bigint("workflowInstanceId", { mode: "number", unsigned: true }),
    approvalRequestId: bigint("approvalRequestId", { mode: "number", unsigned: true }),
    actionUrl: varchar("actionUrl", { length: 1000 }),
    actionLabel: varchar("actionLabel", { length: 255 }),
    data: json("data").default("{}"),
    expiresAt: timestamp("expiresAt"),
    readAt: timestamp("readAt"),
    sentAt: timestamp("sentAt"),
    deliveredAt: timestamp("deliveredAt"),
    dismissedAt: timestamp("dismissedAt"),
    metadata: json("metadata"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [
    index("notif_user_idx").on(table.userId),
    index("notif_type_idx").on(table.notificationType),
    index("notif_status_idx").on(table.status),
    index("notif_priority_idx").on(table.priority),
    index("notif_task_idx").on(table.taskId),
    index("notif_agent_idx").on(table.agentId),
    index("notif_created_idx").on(table.createdAt),
  ]
);

export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = typeof notifications.$inferInsert;

// ============================================================
// 7. APPROVAL REQUESTS table
// ============================================================
export const approvalRequests = mysqlTable(
  "approval_requests",
  {
    id: serial("id").primaryKey(),
    title: varchar("title", { length: 500 }).notNull(),
    description: text("description"),
    requestType: mysqlEnum("requestType", [
      "accounting_operation", "workflow_execution", "schedule_change",
      "rule_override", "budget_exceeded", "custom",
    ]).notNull(),
    status: mysqlEnum("approvalStatus", [
      "pending", "approved", "rejected", "escalated", "expired", "cancelled",
    ]).default("pending").notNull(),
    priority: mysqlEnum("approvalPriority", ["low", "normal", "high", "urgent"]).default("normal").notNull(),
    requesterId: bigint("requesterId", { mode: "number", unsigned: true }).notNull(),
    approverId: bigint("approverId", { mode: "number", unsigned: true }),
    currentStep: bigint("currentStep", { mode: "number", unsigned: true }).default(1),
    totalSteps: bigint("totalSteps", { mode: "number", unsigned: true }).default(1),
    workflowInstanceId: bigint("workflowInstanceId", { mode: "number", unsigned: true }),
    taskId: bigint("taskId", { mode: "number", unsigned: true }),
    operationId: bigint("operationId", { mode: "number", unsigned: true }),
    requestedData: json("requestedData").default("{}"),
    responseData: json("responseData").default("{}"),
    approvalChain: json("approvalChain").default("[]"),
    escalationRule: json("escalationRule").default("{}"),
    escalatedTo: bigint("escalatedTo", { mode: "number", unsigned: true }),
    escalatedAt: timestamp("escalatedAt"),
    dueDate: timestamp("dueDate"),
    decidedAt: timestamp("decidedAt"),
    decisionNotes: text("decisionNotes"),
    rejectionReason: text("rejectionReason"),
    metadata: json("metadata"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("appr_status_idx").on(table.status),
    index("appr_requester_idx").on(table.requesterId),
    index("appr_approver_idx").on(table.approverId),
    index("appr_type_idx").on(table.requestType),
    index("appr_workflow_idx").on(table.workflowInstanceId),
    index("appr_task_idx").on(table.taskId),
    index("appr_due_date_idx").on(table.dueDate),
  ]
);

export type ApprovalRequest = typeof approvalRequests.$inferSelect;
export type InsertApprovalRequest = typeof approvalRequests.$inferInsert;

// ============================================================
// 8. RULES table
// ============================================================
export const rules = mysqlTable(
  "rules",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description"),
    ruleType: mysqlEnum("ruleType", [
      "business", "accounting", "validation", "execution",
      "scheduling", "permission", "custom",
    ]).notNull(),
    status: mysqlEnum("ruleStatus", ["active", "inactive", "draft", "deprecated"]).default("active").notNull(),
    version: varchar("version", { length: 50 }).default("1.0.0"),
    priority: bigint("priority", { mode: "number", unsigned: true }).default(100),
    condition: json("condition").notNull(),
    action: json("action").notNull(),
    onViolation: mysqlEnum("onViolation", ["block", "warn", "log", "notify", "escalate"]).default("warn"),
    effectiveFrom: timestamp("effectiveFrom"),
    effectiveTo: timestamp("effectiveTo"),
    appliesTo: json("appliesTo").default("[]"),
    tags: json("tags").default("[]"),
    executionCount: bigint("executionCount", { mode: "number", unsigned: true }).default(0),
    violationCount: bigint("violationCount", { mode: "number", unsigned: true }).default(0),
    metadata: json("metadata"),
    createdBy: bigint("createdBy", { mode: "number", unsigned: true }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("rules_type_idx").on(table.ruleType),
    index("rules_status_idx").on(table.status),
    index("rules_priority_idx").on(table.priority),
    index("rules_name_idx").on(table.name),
  ]
);

export type Rule = typeof rules.$inferSelect;
export type InsertRule = typeof rules.$inferInsert;

// ============================================================
// 9. STATE SNAPSHOTS table
// ============================================================
export const stateSnapshots = mysqlTable(
  "state_snapshots",
  {
    id: serial("id").primaryKey(),
    snapshotType: mysqlEnum("snapshotType", [
      "application", "workflow", "agent", "task", "execution", "recovery",
    ]).notNull(),
    entityId: bigint("entityId", { mode: "number", unsigned: true }),
    entityType: varchar("entityType", { length: 100 }).notNull(),
    stateData: json("stateData").notNull(),
    checksum: varchar("checksum", { length: 64 }),
    isCurrent: boolean("isCurrent").default(false),
    previousSnapshotId: bigint("previousSnapshotId", { mode: "number", unsigned: true }),
    metadata: json("metadata"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [
    index("ss_type_idx").on(table.snapshotType),
    index("ss_entity_idx").on(table.entityId, table.entityType),
    index("ss_current_idx").on(table.isCurrent),
    index("ss_created_idx").on(table.createdAt),
  ]
);

export type StateSnapshot = typeof stateSnapshots.$inferSelect;
export type InsertStateSnapshot = typeof stateSnapshots.$inferInsert;

// ============================================================
// 10. EVENT LOG table
// ============================================================
export const eventLog = mysqlTable(
  "event_log",
  {
    id: serial("id").primaryKey(),
    eventType: mysqlEnum("eventType", [
      "internal", "workflow", "system", "plugin", "audit", "error",
      "agent", "task", "schedule", "notification", "approval", "rule",
    ]).notNull(),
    eventName: varchar("eventName", { length: 255 }).notNull(),
    source: varchar("source", { length: 255 }).notNull(),
    sourceId: bigint("sourceId", { mode: "number", unsigned: true }),
    payload: json("payload").default("{}"),
    correlationId: varchar("correlationId", { length: 255 }),
    parentEventId: bigint("parentEventId", { mode: "number", unsigned: true }),
    severity: mysqlEnum("eventSeverity", ["debug", "info", "warning", "error", "critical"]).default("info"),
    processed: boolean("processed").default(false),
    processedAt: timestamp("processedAt"),
    handlerResults: json("handlerResults"),
    metadata: json("metadata"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [
    index("el_type_idx").on(table.eventType),
    index("el_name_idx").on(table.eventName),
    index("el_source_idx").on(table.source),
    index("el_correlation_idx").on(table.correlationId),
    index("el_processed_idx").on(table.processed),
    index("el_created_idx").on(table.createdAt),
  ]
);

export type EventLog = typeof eventLog.$inferSelect;
export type InsertEventLog = typeof eventLog.$inferInsert;

// ============================================================
// 11. SYSTEM METRICS table
// ============================================================
export const systemMetrics = mysqlTable(
  "system_metrics",
  {
    id: serial("id").primaryKey(),
    metricType: mysqlEnum("metricType", [
      "cpu", "memory", "disk", "network", "queue_depth",
      "active_agents", "active_tasks", "active_workflows",
      "response_time", "throughput", "error_rate", "custom",
    ]).notNull(),
    metricName: varchar("metricName", { length: 255 }).notNull(),
    value: decimal("value", { precision: 18, scale: 4 }).notNull(),
    unit: varchar("unit", { length: 50 }),
    entityId: bigint("entityId", { mode: "number", unsigned: true }),
    entityType: varchar("entityType", { length: 100 }),
    dimensions: json("dimensions").default("{}"),
    sampledAt: timestamp("sampledAt").defaultNow().notNull(),
    metadata: json("metadata"),
  },
  (table) => [
    index("sm_type_idx").on(table.metricType),
    index("sm_name_idx").on(table.metricName),
    index("sm_entity_idx").on(table.entityId, table.entityType),
    index("sm_sampled_idx").on(table.sampledAt),
  ]
);

export type SystemMetric = typeof systemMetrics.$inferSelect;
export type InsertSystemMetric = typeof systemMetrics.$inferInsert;

// ============================================================
// 12. RECOVERY LOGS table
// ============================================================
export const recoveryLogs = mysqlTable(
  "recovery_logs",
  {
    id: serial("id").primaryKey(),
    recoveryType: mysqlEnum("recoveryType", [
      "crash", "workflow", "task", "session", "agent", "service",
    ]).notNull(),
    entityId: bigint("entityId", { mode: "number", unsigned: true }),
    entityType: varchar("entityType", { length: 100 }).notNull(),
    status: mysqlEnum("recoveryStatus", [
      "detected", "in_progress", "recovered", "failed", "rollback_initiated", "rollback_complete",
    ]).default("detected").notNull(),
    failureReason: text("failureReason"),
    failureDetails: json("failureDetails"),
    snapshotId: bigint("snapshotId", { mode: "number", unsigned: true }),
    recoveryActions: json("recoveryActions").default("[]"),
    recoveryResult: json("recoveryResult"),
    rollbackActions: json("rollbackActions").default("[]"),
    autoRetryCount: bigint("autoRetryCount", { mode: "number", unsigned: true }).default(0),
    maxAutoRetries: bigint("maxAutoRetries", { mode: "number", unsigned: true }).default(3),
    startedAt: timestamp("startedAt"),
    completedAt: timestamp("completedAt"),
    durationMs: bigint("durationMs", { mode: "number", unsigned: true }),
    metadata: json("metadata"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [
    index("rl_type_idx").on(table.recoveryType),
    index("rl_status_idx").on(table.status),
    index("rl_entity_idx").on(table.entityId, table.entityType),
    index("rl_created_idx").on(table.createdAt),
  ]
);

export type RecoveryLog = typeof recoveryLogs.$inferSelect;
export type InsertRecoveryLog = typeof recoveryLogs.$inferInsert;

// ============================================================
// EXECUTION HISTORY table
// ============================================================
export const executionHistory = mysqlTable(
  "execution_history",
  {
    id: serial("id").primaryKey(),
    executionType: mysqlEnum("executionType", [
      "workflow", "task", "schedule", "agent_action", "rule_evaluation",
      "approval_decision", "notification_sent",
    ]).notNull(),
    entityId: bigint("entityId", { mode: "number", unsigned: true }).notNull(),
    entityType: varchar("entityType", { length: 100 }).notNull(),
    status: mysqlEnum("executionStatus", [
      "started", "completed", "failed", "cancelled", "timeout",
    ]).notNull(),
    startedAt: timestamp("startedAt").defaultNow().notNull(),
    completedAt: timestamp("completedAt"),
    durationMs: bigint("durationMs", { mode: "number", unsigned: true }),
    inputData: json("inputData").default("{}"),
    outputData: json("outputData").default("{}"),
    errorData: json("errorData"),
    triggeredBy: varchar("triggeredBy", { length: 255 }),
    agentId: bigint("agentId", { mode: "number", unsigned: true }),
    metadata: json("metadata"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [
    index("eh_type_idx").on(table.executionType),
    index("eh_entity_idx").on(table.entityId, table.entityType),
    index("eh_status_idx").on(table.status),
    index("eh_agent_idx").on(table.agentId),
    index("eh_created_idx").on(table.createdAt),
  ]
);

export type ExecutionHistory = typeof executionHistory.$inferSelect;
export type InsertExecutionHistory = typeof executionHistory.$inferInsert;

// ============================================================
// BACKGROUND JOBS table
// ============================================================
export const backgroundJobs = mysqlTable(
  "background_jobs",
  {
    id: serial("id").primaryKey(),
    jobType: varchar("jobType", { length: 255 }).notNull(),
    queueName: varchar("queueName", { length: 255 }).default("default").notNull(),
    status: mysqlEnum("jobStatus", [
      "pending", "queued", "running", "completed", "failed", "cancelled", "retrying",
    ]).default("pending").notNull(),
    priority: mysqlEnum("jobPriority", ["low", "normal", "high", "critical"]).default("normal").notNull(),
    payload: json("payload").default("{}"),
    result: json("result"),
    error: text("error"),
    workerId: varchar("workerId", { length: 255 }),
    attempts: bigint("attempts", { mode: "number", unsigned: true }).default(0),
    maxAttempts: bigint("maxAttempts", { mode: "number", unsigned: true }).default(3),
    startedAt: timestamp("startedAt"),
    completedAt: timestamp("completedAt"),
    scheduledAt: timestamp("scheduledAt"),
    timeoutSeconds: bigint("timeoutSeconds", { mode: "number", unsigned: true }).default(300),
    metadata: json("metadata"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("bj_status_idx").on(table.status),
    index("bj_queue_idx").on(table.queueName),
    index("bj_type_idx").on(table.jobType),
    index("bj_priority_idx").on(table.priority),
    index("bj_scheduled_idx").on(table.scheduledAt),
    index("bj_created_idx").on(table.createdAt),
  ]
);

export type BackgroundJob = typeof backgroundJobs.$inferSelect;
export type InsertBackgroundJob = typeof backgroundJobs.$inferInsert;
