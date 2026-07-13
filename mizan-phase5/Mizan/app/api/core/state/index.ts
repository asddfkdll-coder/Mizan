// ============================================================
// Module 9: State Management
// ============================================================
// Application State, Workflow State, Agent State, Task State,
// Execution State, Recovery State, Synchronization, Persistence

import { getDb } from "../../queries/connection";
import { stateSnapshots } from "../../../db/schema";
import { eq, and, desc, sql } from "drizzle-orm";

// ============================================================
// TYPES
// ============================================================
export type SnapshotType = "application" | "workflow" | "agent" | "task" | "execution" | "recovery";

export interface StateSnapshotInput {
  snapshotType: SnapshotType;
  entityId?: number;
  entityType: string;
  stateData: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

export interface StateDiff {
  added: Record<string, unknown>;
  removed: string[];
  modified: Record<string, { old: unknown; new: unknown }>;
}

// ============================================================
// STATE MANAGER
// ============================================================
export class StateManager {
  private inMemoryStates: Map<string, Record<string, unknown>> = new Map();

  private getKey(snapshotType: SnapshotType, entityId?: number, entityType?: string): string {
    return `${snapshotType}:${entityType || "global"}:${entityId || 0}`;
  }

  // In-memory state operations
  setState(snapshotType: SnapshotType, entityId: number | undefined, entityType: string, data: Record<string, unknown>): void {
    const key = this.getKey(snapshotType, entityId, entityType);
    this.inMemoryStates.set(key, { ...this.inMemoryStates.get(key), ...data });
  }

  getState(snapshotType: SnapshotType, entityId: number | undefined, entityType: string): Record<string, unknown> | undefined {
    const key = this.getKey(snapshotType, entityId, entityType);
    return this.inMemoryStates.get(key);
  }

  clearState(snapshotType: SnapshotType, entityId: number | undefined, entityType: string): void {
    const key = this.getKey(snapshotType, entityId, entityType);
    this.inMemoryStates.delete(key);
  }

  // Persistence
  async persist(input: StateSnapshotInput): Promise<number> {
    const db = getDb();

    // Calculate checksum
    const stateJson = JSON.stringify(input.stateData);
    const checksum = await this.calculateChecksum(stateJson);

    // Mark previous snapshot as not current
    if (input.entityId) {
      await db.update(stateSnapshots)
        .set({ isCurrent: false })
        .where(
          and(
            eq(stateSnapshots.snapshotType, input.snapshotType),
            eq(stateSnapshots.entityId, input.entityId),
            eq(stateSnapshots.entityType, input.entityType)
          )
        );
    }

    const result = await db.insert(stateSnapshots).values({
      snapshotType: input.snapshotType,
      entityId: input.entityId,
      entityType: input.entityType,
      stateData: input.stateData,
      checksum,
      isCurrent: true,
      metadata: input.metadata || {},
    });

    // Also update in-memory
    this.setState(input.snapshotType, input.entityId, input.entityType, input.stateData);

    return Number(result[0].insertId);
  }

  async restore(snapshotType: SnapshotType, entityId: number, entityType: string): Promise<Record<string, unknown> | null> {
    const db = getDb();
    const result = await db.select().from(stateSnapshots)
      .where(
        and(
          eq(stateSnapshots.snapshotType, snapshotType),
          eq(stateSnapshots.entityId, entityId),
          eq(stateSnapshots.entityType, entityType),
          eq(stateSnapshots.isCurrent, true)
        )
      )
      .orderBy(desc(stateSnapshots.createdAt))
      .limit(1);

    if (!result[0]) return null;

    // Update in-memory
    this.setState(snapshotType, entityId, entityType, result[0].stateData as Record<string, unknown>);

    return result[0].stateData as Record<string, unknown>;
  }

  async getSnapshotHistory(snapshotType: SnapshotType, entityId: number, entityType: string, limit = 10) {
    const db = getDb();
    return db.select().from(stateSnapshots)
      .where(
        and(
          eq(stateSnapshots.snapshotType, snapshotType),
          eq(stateSnapshots.entityId, entityId),
          eq(stateSnapshots.entityType, entityType)
        )
      )
      .orderBy(desc(stateSnapshots.createdAt))
      .limit(limit);
  }

  async diffSnapshots(snapshotId1: number, snapshotId2: number): Promise<StateDiff | null> {
    const db = getDb();
    const s1 = await db.select().from(stateSnapshots).where(eq(stateSnapshots.id, snapshotId1)).limit(1);
    const s2 = await db.select().from(stateSnapshots).where(eq(stateSnapshots.id, snapshotId2)).limit(1);

    if (!s1[0] || !s2[0]) return null;

    const data1 = s1[0].stateData as Record<string, unknown>;
    const data2 = s2[0].stateData as Record<string, unknown>;

    return this.calculateDiff(data1, data2);
  }

  async verifyIntegrity(snapshotId: number): Promise<boolean> {
    const db = getDb();
    const snapshot = await db.select().from(stateSnapshots).where(eq(stateSnapshots.id, snapshotId)).limit(1);
    if (!snapshot[0]) return false;

    const expectedChecksum = await this.calculateChecksum(JSON.stringify(snapshot[0].stateData));
    return snapshot[0].checksum === expectedChecksum;
  }

  private async calculateChecksum(data: string): Promise<string> {
    // Simple hash for checksum
    let hash = 0;
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = ((hash << 5) - hash + char) | 0;
    }
    return Math.abs(hash).toString(16).padStart(16, "0");
  }

  private calculateDiff(oldData: Record<string, unknown>, newData: Record<string, unknown>): StateDiff {
    const added: Record<string, unknown> = {};
    const removed: string[] = [];
    const modified: Record<string, { old: unknown; new: unknown }> = {};

    for (const key of Object.keys(newData)) {
      if (!(key in oldData)) {
        added[key] = newData[key];
      } else if (JSON.stringify(oldData[key]) !== JSON.stringify(newData[key])) {
        modified[key] = { old: oldData[key], new: newData[key] };
      }
    }

    for (const key of Object.keys(oldData)) {
      if (!(key in newData)) {
        removed.push(key);
      }
    }

    return { added, removed, modified };
  }

  // Synchronization helpers
  async syncState(snapshotType: SnapshotType, entityId: number, entityType: string): Promise<boolean> {
    const memoryState = this.getState(snapshotType, entityId, entityType);
    if (!memoryState) {
      const persisted = await this.restore(snapshotType, entityId, entityType);
      return persisted !== null;
    }

    // Persist current memory state
    await this.persist({ snapshotType, entityId, entityType, stateData: memoryState });
    return true;
  }

  getAllMemoryStates(): Array<{ key: string; state: Record<string, unknown> }> {
    return Array.from(this.inMemoryStates.entries()).map(([key, state]) => ({ key, state }));
  }

  clearAllMemory(): void {
    this.inMemoryStates.clear();
  }
}

export const stateManager = new StateManager();

// ============================================================
// STATE OBSERVER - Reactive state updates
// ============================================================
export class StateObserver {
  private subscribers: Map<string, Array<(state: Record<string, unknown>) => void>> = new Map();

  subscribe(snapshotType: SnapshotType, entityType: string, entityId: number, callback: (state: Record<string, unknown>) => void): () => void {
    const key = `${snapshotType}:${entityType}:${entityId}`;
    const existing = this.subscribers.get(key) || [];
    existing.push(callback);
    this.subscribers.set(key, existing);

    return () => {
      const arr = this.subscribers.get(key) || [];
      const idx = arr.indexOf(callback);
      if (idx > -1) arr.splice(idx, 1);
    };
  }

  notify(snapshotType: SnapshotType, entityType: string, entityId: number, state: Record<string, unknown>): void {
    const key = `${snapshotType}:${entityType}:${entityId}`;
    const callbacks = this.subscribers.get(key) || [];
    for (const cb of callbacks) {
      try { cb(state); } catch { /* */ }
    }
  }
}

export const stateObserver = new StateObserver();
