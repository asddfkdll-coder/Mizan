// ============================================================
// Module 10: Event Bus
// ============================================================
// Event Publishing, Event Subscription, Internal Events,
// Workflow Events, System Events, Plugin Events, Audit Events, Error Events

import { getDb } from "../../queries/connection";
import { eventLog } from "../../../db/schema";
import { eq, and, desc, sql } from "drizzle-orm";

// ============================================================
// TYPES
// ============================================================
export type EventType = "internal" | "workflow" | "system" | "plugin" | "audit" | "error" | "agent" | "task" | "schedule" | "notification" | "approval" | "rule";
export type EventSeverity = "debug" | "info" | "warning" | "error" | "critical";

export interface MizanEvent {
  eventType: EventType;
  eventName: string;
  source: string;
  sourceId?: number;
  payload: Record<string, unknown>;
  correlationId?: string;
  parentEventId?: number;
  severity?: EventSeverity;
  metadata?: Record<string, unknown>;
}

export interface EventSubscription {
  id: string;
  eventTypes?: EventType[];
  eventNames?: string[];
  sources?: string[];
  handler: (event: MizanEvent) => Promise<void> | void;
  filter?: (event: MizanEvent) => boolean;
}

// ============================================================
// EVENT BUS
// ============================================================
export class EventBus {
  private subscribers: Map<string, EventSubscription> = new Map();
  private globalHandlers: Array<(event: MizanEvent) => Promise<void> | void> = [];
  private history: MizanEvent[] = [];
  private maxHistorySize = 1000;

  subscribe(subscription: Omit<EventSubscription, "id">): string {
    const id = `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    this.subscribers.set(id, { ...subscription, id });
    return id;
  }

  unsubscribe(subscriptionId: string): boolean {
    return this.subscribers.delete(subscriptionId);
  }

  onGlobal(handler: (event: MizanEvent) => Promise<void> | void): () => void {
    this.globalHandlers.push(handler);
    return () => {
      const idx = this.globalHandlers.indexOf(handler);
      if (idx > -1) this.globalHandlers.splice(idx, 1);
    };
  }

  async publish(event: MizanEvent): Promise<void> {
    const fullEvent: MizanEvent = {
      severity: "info",
      ...event,
    };

    // Store in history
    this.history.push(fullEvent);
    if (this.history.length > this.maxHistorySize) {
      this.history = this.history.slice(-this.maxHistorySize);
    }

    // Persist to database
    try {
      const db = getDb();
      await db.insert(eventLog).values({
        eventType: fullEvent.eventType,
        eventName: fullEvent.eventName,
        source: fullEvent.source,
        sourceId: fullEvent.sourceId,
        payload: fullEvent.payload,
        correlationId: fullEvent.correlationId,
        parentEventId: fullEvent.parentEventId,
        severity: fullEvent.severity,
        processed: true,
        processedAt: new Date(),
      });
    } catch {
      // Non-blocking
    }

    // Dispatch to matching subscribers
    const promises: Promise<void>[] = [];

    for (const [, sub] of this.subscribers) {
      if (this.matchesSubscription(fullEvent, sub)) {
        promises.push(
          Promise.resolve().then(async () => {
            try { await sub.handler(fullEvent); } catch { /* */ }
          })
        );
      }
    }

    // Dispatch to global handlers
    for (const handler of this.globalHandlers) {
      promises.push(
        Promise.resolve().then(async () => {
          try { await handler(fullEvent); } catch { /* */ }
        })
      );
    }

    await Promise.all(promises);
  }

  async publishAsync(event: MizanEvent): Promise<void> {
    // Non-blocking publish
    this.publish(event).catch(() => {});
  }

  private matchesSubscription(event: MizanEvent, sub: EventSubscription): boolean {
    if (sub.eventTypes && !sub.eventTypes.includes(event.eventType)) return false;
    if (sub.eventNames && !sub.eventNames.includes(event.eventName)) return false;
    if (sub.sources && !sub.sources.includes(event.source)) return false;
    if (sub.filter && !sub.filter(event)) return false;
    return true;
  }

  getHistory(filter?: { eventType?: EventType; source?: string; limit?: number }): MizanEvent[] {
    let filtered = this.history;
    if (filter?.eventType) filtered = filtered.filter((e) => e.eventType === filter.eventType);
    if (filter?.source) filtered = filtered.filter((e) => e.source === filter.source);
    if (filter?.limit) filtered = filtered.slice(-filter.limit);
    return filtered;
  }

  clearHistory(): void {
    this.history = [];
  }

  getSubscriberCount(): number {
    return this.subscribers.size;
  }

  // Quick event creators
  async emitAgentEvent(eventName: string, agentId: number, payload: Record<string, unknown>, severity?: EventSeverity): Promise<void> {
    await this.publish({
      eventType: "agent",
      eventName,
      source: "agent-engine",
      sourceId: agentId,
      payload,
      severity: severity || "info",
    });
  }

  async emitWorkflowEvent(eventName: string, workflowId: number, payload: Record<string, unknown>, severity?: EventSeverity): Promise<void> {
    await this.publish({
      eventType: "workflow",
      eventName,
      source: "workflow-engine",
      sourceId: workflowId,
      payload,
      severity: severity || "info",
    });
  }

  async emitTaskEvent(eventName: string, taskId: number, payload: Record<string, unknown>, severity?: EventSeverity): Promise<void> {
    await this.publish({
      eventType: "task",
      eventName,
      source: "task-manager",
      sourceId: taskId,
      payload,
      severity: severity || "info",
    });
  }

  async emitSystemEvent(eventName: string, payload: Record<string, unknown>, severity: EventSeverity = "info"): Promise<void> {
    await this.publish({
      eventType: "system",
      eventName,
      source: "system",
      payload,
      severity,
    });
  }

  async emitErrorEvent(error: Error, source: string, sourceId?: number, correlationId?: string): Promise<void> {
    await this.publish({
      eventType: "error",
      eventName: "error_occurred",
      source,
      sourceId,
      payload: {
        message: error.message,
        stack: error.stack,
        name: error.name,
      },
      severity: "error",
      correlationId,
    });
  }

  async emitAuditEvent(eventName: string, userId: number, action: string, details: Record<string, unknown>): Promise<void> {
    await this.publish({
      eventType: "audit",
      eventName,
      source: "audit",
      payload: {
        userId,
        action,
        details,
        timestamp: new Date().toISOString(),
      },
      severity: "info",
    });
  }
}

export const eventBus = new EventBus();

// ============================================================
// EVENT LOG QUERIES
// ============================================================
export class EventLogQueries {
  async query(filters?: {
    eventType?: EventType;
    eventName?: string;
    source?: string;
    severity?: EventSeverity;
    correlationId?: string;
    fromDate?: Date;
    toDate?: Date;
    processed?: boolean;
  }, limit = 50, offset = 0) {
    const db = getDb();
    const conditions = [];

    if (filters?.eventType) conditions.push(eq(eventLog.eventType, filters.eventType));
    if (filters?.eventName) conditions.push(eq(eventLog.eventName, filters.eventName));
    if (filters?.source) conditions.push(eq(eventLog.source, filters.source));
    if (filters?.severity) conditions.push(eq(eventLog.severity, filters.severity));
    if (filters?.correlationId) conditions.push(eq(eventLog.correlationId, filters.correlationId));
    if (filters?.processed !== undefined) conditions.push(eq(eventLog.processed, filters.processed));

    if (conditions.length > 0) {
      return db.select().from(eventLog)
        .where(and(...conditions))
        .orderBy(desc(eventLog.createdAt))
        .limit(limit)
        .offset(offset);
    }

    return db.select().from(eventLog)
      .orderBy(desc(eventLog.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getByCorrelationId(correlationId: string) {
    const db = getDb();
    return db.select().from(eventLog)
      .where(eq(eventLog.correlationId, correlationId))
      .orderBy(eventLog.createdAt);
  }

  async markProcessed(eventId: number, handlerResults?: Record<string, unknown>): Promise<void> {
    const db = getDb();
    await db.update(eventLog)
      .set({ processed: true, processedAt: new Date(), handlerResults: handlerResults || {} })
      .where(eq(eventLog.id, eventId));
  }

  async getStats() {
    const db = getDb();
    const all = await db.select().from(eventLog);

    return {
      total: all.length,
      processed: all.filter((e) => e.processed).length,
      unprocessed: all.filter((e) => !e.processed).length,
      byType: all.reduce((acc, e) => {
        acc[e.eventType] = (acc[e.eventType] || 0) + 1;
        return acc;
      }, {} as Record<string, number>),
      bySeverity: all.reduce((acc, e) => {
        acc[e.severity] = (acc[e.severity] || 0) + 1;
        return acc;
      }, {} as Record<string, number>),
    };
  }
}

export const eventLogQueries = new EventLogQueries();
