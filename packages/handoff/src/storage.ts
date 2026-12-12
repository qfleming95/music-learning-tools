/**
 * @mlt/handoff - Storage
 *
 * Implements the "handoff slot" mechanism using IndexedDB with localStorage fallback.
 * The slot is a one-time transfer: write once, read once, then clear.
 *
 * DESIGN NOTES:
 * - IndexedDB is preferred for larger payloads and better structured data.
 * - localStorage fallback for browsers with IndexedDB issues.
 * - Handoff slot is keyed by a unique handoff ID.
 * - Slot auto-expires after 5 minutes to prevent stale data.
 */

import { SNAPSHOT_SCHEMA_VERSION } from './types.js';
import type { SingingTrainerSnapshot, HandoffSlotData } from './types.js';

// ============================================================================
// Constants
// ============================================================================

const DB_NAME = 'mlt-handoff';
const DB_VERSION = 1;
const STORE_NAME = 'handoff-slots';
const STORAGE_KEY = 'mlt-handoff-slot';
const SLOT_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes

// ============================================================================
// IndexedDB Utilities
// ============================================================================

/**
 * Open the IndexedDB database.
 */
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      reject(new Error('Failed to open IndexedDB'));
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'handoffId' });
      }
    };
  });
}

export function generateHandoffId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  return `handoff-${timestamp}-${random}`;
}

// A transfer is keyed by the URL id. Never clear another tab's pending score.
async function transaction<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore, done: (value: T) => void) => void,
): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      let result: T;
      tx.oncomplete = () => resolve(result);
      tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('Handoff storage failed'));
      run(tx.objectStore(STORE_NAME), value => { result = value; });
    });
  } finally {
    db.close();
  }
}

function fresh(data: HandoffSlotData): boolean {
  return Date.now() - data.writtenAt <= SLOT_EXPIRY_MS;
}

function localSlots(): HandoffSlotData[] {
  const slots: HandoffSlotData[] = [];
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (!key || (key !== STORAGE_KEY && !key.startsWith(STORAGE_KEY + ':'))) continue;
      try {
        const entry = JSON.parse(localStorage.getItem(key) ?? 'null') as HandoffSlotData;
        if (entry?.handoffId && fresh(entry)) slots.push(entry);
        else localStorage.removeItem(key);
      } catch { /* Ignore malformed entries. */ }
    }
  } catch { /* Storage may be disabled. */ }
  return slots;
}

export async function writeHandoffSlot(snapshot: SingingTrainerSnapshot): Promise<string> {
  const handoffId = generateHandoffId();
  const data = { snapshot, writtenAt: Date.now(), handoffId };
  localSlots();
  try {
    await transaction<void>('readwrite', store => {
      store.add(data);
      const cursor = store.openCursor();
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (!row) return;
        if (!fresh(row.value)) row.delete();
        row.continue();
      };
    });
  } catch {
    localStorage.setItem(STORAGE_KEY + ':' + handoffId, JSON.stringify(data));
  }
  return handoffId;
}

export async function readHandoffSlotData(id?: string): Promise<HandoffSlotData | null> {
  const slots = localSlots();
  try {
    const records = await transaction<HandoffSlotData[]>('readonly', (store, done) => {
      const request = store.getAll(id);
      request.onsuccess = () => done(request.result);
    });
    slots.push(...records);
  } catch { /* Local fallback is still available. */ }
  return slots.filter(slot => (!id || slot.handoffId === id) && fresh(slot))
    .sort((a, b) => b.writtenAt - a.writtenAt)[0] ?? null;
}

export async function readHandoffSlot(id?: string): Promise<SingingTrainerSnapshot | null> {
  return (await readHandoffSlotData(id))?.snapshot ?? null;
}

export async function clearHandoffSlot(id?: string): Promise<void> {
  const key = id ?? (await readHandoffSlotData())?.handoffId;
  if (!key) return;
  try {
    localStorage.removeItem(STORAGE_KEY + ':' + key);
    const legacy = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (legacy?.handoffId === key) localStorage.removeItem(STORAGE_KEY);
  } catch { /* Local storage can be unavailable. */ }
  try {
    await transaction<void>('readwrite', store => { store.delete(key); });
  } catch { /* The slot also expires automatically. */ }
}

export async function consumeHandoffSlot(
  id?: string,
  source?: SingingTrainerSnapshot['sourceApp'],
): Promise<SingingTrainerSnapshot | null> {
  const key = id ?? (await readHandoffSlotData())?.handoffId;
  if (!key) return null;
  const valid = (slot?: HandoffSlotData) => slot && fresh(slot) &&
    (!source || slot.snapshot?.sourceApp === source) &&
    slot.snapshot?.schemaVersion === SNAPSHOT_SCHEMA_VERSION;
  try {
    const snapshot = await transaction<SingingTrainerSnapshot | null>('readwrite', (store, done) => {
      const request = store.get(key);
      request.onsuccess = () => {
        if (!valid(request.result)) return done(null);
        store.delete(key);
        done(request.result.snapshot);
      };
    });
    if (snapshot) return snapshot;
  } catch { /* Try a local-only transfer. */ }
  const slot = localSlots().find(item => item.handoffId === key);
  if (!slot || !valid(slot)) return null;
  localStorage.removeItem(STORAGE_KEY + ':' + key);
  if (localStorage.getItem(STORAGE_KEY) === JSON.stringify(slot)) localStorage.removeItem(STORAGE_KEY);
  return slot.snapshot;
}
