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
