// ============================================================
// Message Router
// Handles message CRUD and NLP processing
// ============================================================

import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { getDb } from "../queries/connection";
import { messages, conversations, auditLogs } from "../../db/schema";
import { eq } from "drizzle-orm";
import { ConversationEngine } from "../core/intelligence/conversation-engine";
import type { ConversationContext } from "../types/accounting";

// Store engine instances per conversation
const engineInstances = new Map<number, ConversationEngine>();

function getEngine(conversationId: number, context?: ConversationContext): ConversationEngine {
  if (!engineInstances.has(conversationId)) {
    engineInstances.set(conversationId, new ConversationEngine(context));
  }
  return engineInstances.get(conversationId)!;
}

export const messageRouter = createRouter({
  // Send a message and get AI response
  send: publicQuery
    .input(
      z.object({
        conversationId: z.number().int().positive(),
        userId: z.number().int().positive(),
        content: z.string().min(1).max(5000),
        metadata: z.record(z.string(), z.unknown()).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      const startTime = Date.now();

      // 1. Verify conversation exists
      const conv = await db
        .select()
        .from(conversations)
        .where(eq(conversations.id, input.conversationId))
        .limit(1);

      if (!conv[0]) {
        throw new Error("Conversation not found");
      }

      // 2. Save user message
      const userMsgResult = await db.insert(messages).values({
        conversationId: input.conversationId,
        role: "user",
        content: input.content,
        originalText: input.content,
        status: "sent",
        language: "ar",
        metadata: input.metadata || {},
      });
      const userMsgId = Number(userMsgResult[0].insertId);

      // 3. Process with NLP engine
      const engine = getEngine(input.conversationId);
      const nlpResult = await engine.processMessage(input.content);

      // 4. Save AI response
      const assistantContent = buildAssistantResponse(nlpResult);
      const assistantMsgResult = await db.insert(messages).values({
        conversationId: input.conversationId,
        role: "assistant",
        content: assistantContent,
        intent: nlpResult.operation.type,
        intentConfidence: nlpResult.confidence.toString(),
        entities: nlpResult.entities as unknown as Record<string, unknown>,
        extractedData: nlpResult.operation as unknown as Record<string, unknown>,
        missingFields: nlpResult.missingFields.map((f) => f.field),
        clarifyingQuestions: nlpResult.clarifyingQuestions,
        status: "sent",
        language: "ar",
        metadata: {
          processingTimeMs: nlpResult.processingTimeMs,
          dialect: nlpResult.dialect,
          confidence: nlpResult.confidence,
        },
      });
      const assistantMsgId = Number(assistantMsgResult[0].insertId);

      // 5. Update conversation
      await db
        .update(conversations)
        .set({
          confidenceScore: nlpResult.confidence.toString(),
          dialectDetected: nlpResult.dialect,
          contextData: {
            lastOperationType: nlpResult.operation.type,
            lastConfidence: nlpResult.confidence,
            extractedEntities: nlpResult.entities.map((e) => e.value),
          } as unknown as Record<string, unknown>,
          updatedAt: new Date(),
        })
        .where(eq(conversations.id, input.conversationId));

      // 6. Log to audit
      await db.insert(auditLogs).values({
        userId: input.userId,
        conversationId: input.conversationId,
        messageId: userMsgId,
        action: "message_received",
        severity: "info",
        details: {
          intent: nlpResult.operation.type,
          confidence: nlpResult.confidence,
          processingTimeMs: nlpResult.processingTimeMs,
          missingFields: nlpResult.missingFields.length,
        },
      });

      const processingTimeMs = Date.now() - startTime;

      return {
        userMessage: {
          id: userMsgId,
          content: input.content,
          role: "user",
        },
        assistantMessage: {
          id: assistantMsgId,
          content: assistantContent,
          role: "assistant",
          intent: nlpResult.operation.type,
          confidence: nlpResult.confidence,
          missingFields: nlpResult.missingFields,
          clarifyingQuestions: nlpResult.clarifyingQuestions,
          operation: nlpResult.operation,
        },
        processingTimeMs,
      };
    }),

  // Get messages for a conversation
  list: publicQuery
    .input(
      z.object({
        conversationId: z.number().int().positive(),
        limit: z.number().int().min(1).max(200).default(50),
        offset: z.number().int().min(0).default(0),
      })
    )
    .query(async ({ input }) => {
      const db = getDb();
      const result = await db
        .select()
        .from(messages)
        .where(eq(messages.conversationId, input.conversationId))
        .orderBy(messages.createdAt)
        .limit(input.limit)
        .offset(input.offset);

      return result;
    }),

  // Get a single message
  getById: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => {
      const db = getDb();
      const result = await db
        .select()
        .from(messages)
        .where(eq(messages.id, input.id))
        .limit(1);

      return result[0] || null;
    }),

  // Process a message (NLP only, no DB save)
  process: publicQuery
    .input(
      z.object({
        content: z.string().min(1).max(5000),
        context: z.record(z.string(), z.unknown()).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const engine = new ConversationEngine(input.context as ConversationContext | undefined);
      const result = await engine.processMessage(input.content);
      return result;
    }),
});

// Build a natural Arabic response from NLP result
function buildAssistantResponse(nlpResult: {
  operation: { type: string; amount?: { value: number; currency: string }; party?: { name: string }; missingFields: Array<{ question: string; priority: string }>; clarifyingQuestions: string[] };
  confidence: number;
  intent: { primaryType: string; suggestedAccounts: string[] };
}): string {
  const { operation, confidence } = nlpResult;
  const parts: string[] = [];

  // Acknowledge understanding
  if (confidence > 0.7) {
    parts.push("فهمتك.");
  } else if (confidence > 0.4) {
    parts.push("أعتقد أنني فهمت جزءاً مما تقول.");
  } else {
    parts.push("أحتاج مزيداً من التفاصيل لفهم طلبك بشكل أفضل.");
  }

  // Summarize what we understood
  if (operation.amount) {
    parts.push(`المبلغ: ${operation.amount.value.toLocaleString("ar-SA")} ${operation.amount.currency}.`);
  }

  if (operation.party) {
    parts.push(`${operation.type === "expense" || operation.type === "purchase" ? "المستفيد/المورد" : "الطرف"}: ${operation.party.name}.`);
  }

  // Operation type description
  const typeDescriptions: Record<string, string> = {
    expense: "عملية دفع/مصروفات",
    revenue: "عملية تحصيل/إيرادات",
    purchase: "عملية شراء",
    sale: "عملية بيع",
    transfer: "عملية تحويل",
    debt: "تسجيل دين",
    loan: "سلفة",
    advance: "عهدة",
    salary: "مرتب",
    rent: "إيجار",
    invoice: "فاتورة",
    discount: "خصم",
    tax: "ضريبة",
    bank_reconcile: "مطابقة بنكية",
    deposit: "إيداع",
    withdrawal: "سحب",
    unknown: "عملية غير محددة",
  };

  parts.push(`نوع العملية: ${typeDescriptions[operation.type] || operation.type}.`);

  // Missing fields questions
  const requiredMissing = operation.missingFields.filter((f) => f.priority === "required");
  if (requiredMissing.length > 0) {
    parts.push("\nأحتاج بعض المعلومات الإضافية:");
    for (const field of requiredMissing) {
      parts.push(`• ${field.question}`);
    }
  }

  // If ready for review
  if (requiredMissing.length === 0 && operation.amount) {
    parts.push("\nهل تريد مراجعة العملية والموافقة عليها؟");
  }

  return parts.join("\n");
}
