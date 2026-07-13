// ============================================================
// Conversation Router
// Handles conversation CRUD operations
// ============================================================

import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { getDb } from "../queries/connection";
import { conversations, messages } from "../../db/schema";
import { eq, and, desc, sql } from "drizzle-orm";

export const conversationRouter = createRouter({
  // Create a new conversation
  create: publicQuery
    .input(
      z.object({
        title: z.string().min(1).max(255).default("محادثة جديدة"),
        userId: z.number().int().positive(),
        languageDetected: z.string().default("ar"),
        metadata: z.record(z.string(), z.unknown()).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      const result = await db.insert(conversations).values({
        userId: input.userId,
        title: input.title,
        languageDetected: input.languageDetected,
        status: "active",
        metadata: input.metadata || {},
      });

      const insertedId = Number(result[0].insertId);
      const conversation = await db
        .select()
        .from(conversations)
        .where(eq(conversations.id, insertedId))
        .limit(1);

      return conversation[0];
    }),

  // Get conversation by ID with messages
  getById: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => {
      const db = getDb();
      const conversation = await db
        .select()
        .from(conversations)
        .where(eq(conversations.id, input.id))
        .limit(1);

      if (!conversation[0]) {
        throw new Error("Conversation not found");
      }

      const msgs = await db
        .select()
        .from(messages)
        .where(eq(messages.conversationId, input.id))
        .orderBy(messages.createdAt);

      return {
        ...conversation[0],
        messages: msgs,
      };
    }),

  // List conversations for a user
  list: publicQuery
    .input(
      z.object({
        userId: z.number().int().positive(),
        status: z.enum(["active", "paused", "completed", "archived"]).optional(),
        limit: z.number().int().min(1).max(100).default(20),
        offset: z.number().int().min(0).default(0),
      })
    )
    .query(async ({ input }) => {
      const db = getDb();
      const conditions = [eq(conversations.userId, input.userId)];

      if (input.status) {
        conditions.push(eq(conversations.status, input.status));
      }

      const result = await db
        .select()
        .from(conversations)
        .where(and(...conditions))
        .orderBy(desc(conversations.updatedAt))
        .limit(input.limit)
        .offset(input.offset);

      return result;
    }),

  // Update conversation
  update: publicQuery
    .input(
      z.object({
        id: z.number().int().positive(),
        title: z.string().min(1).max(255).optional(),
        status: z.enum(["active", "paused", "completed", "archived"]).optional(),
        metadata: z.record(z.string(), z.unknown()).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      const { id, ...updates } = input;

      await db
        .update(conversations)
        .set({
          ...updates,
          updatedAt: new Date(),
        })
        .where(eq(conversations.id, id));

      const updated = await db
        .select()
        .from(conversations)
        .where(eq(conversations.id, id))
        .limit(1);

      return updated[0];
    }),

  // Delete conversation
  delete: publicQuery
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await db.delete(conversations).where(eq(conversations.id, input.id));
      return { success: true };
    }),

  // Get conversation statistics
  stats: publicQuery
    .input(z.object({ userId: z.number().int().positive() }))
    .query(async ({ input }) => {
      const db = getDb();

      const total = await db
        .select({ count: sql<number>`count(*)` })
        .from(conversations)
        .where(eq(conversations.userId, input.userId));

      const active = await db
        .select({ count: sql<number>`count(*)` })
        .from(conversations)
        .where(
          and(
            eq(conversations.userId, input.userId),
            eq(conversations.status, "active")
          )
        );

      return {
        total: total[0]?.count || 0,
        active: active[0]?.count || 0,
      };
    }),
});
