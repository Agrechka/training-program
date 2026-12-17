// Offline logging (D14): logs are saved on the phone first and sent to the
// server as an upsert on week_item_id when there is a connection. Resending
// is safe because logs.week_item_id is unique.

import type { Columns } from './values.ts';

export interface PendingLog {
  week_item_id: string;
  done: boolean;
  rpe: number | null;
  note: string | null;
  flexibility: number | null;
  actual: Columns; // actual_*
  /** true = delete the log ("clear") instead of upserting. */
  clear?: boolean;
  /** When it was done. Missing in logs queued by an older version: then it's queued_at. */
  logged_at?: string;
  queued_at: number;
}

export interface OutboxStore {
  all(): Promise<PendingLog[]>;
  put(p: PendingLog): Promise<void>;
  /** Only if it's still the one queued at that moment: a newer tap stays. */
  remove(weekItemId: string, queuedAt: number): Promise<void>;
}

export type Sender = (p: PendingLog) => Promise<void>;

/** IndexedDB store (one object store, keyed by week_item_id: a newer tap replaces an older one). */
export function idbStore(idb: IDBFactory = indexedDB, name = 'training-outbox'): OutboxStore {
  const open = () =>
    new Promise<IDBDatabase>((resolve, reject) => {
      const req = idb.open(name, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('logs', { keyPath: 'week_item_id' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  const tx = async <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => {
    const db = await open();
    return new Promise<T>((resolve, reject) => {
      const t = db.transaction('logs', mode);
      const req = fn(t.objectStore('logs'));
      t.oncomplete = () => { db.close(); resolve(req.result); };
      t.onerror = () => { db.close(); reject(t.error); };
    });
  };
  return {
    all: () => tx('readonly', (s) => s.getAll() as IDBRequest<PendingLog[]>),
    put: async (p) => { await tx('readwrite', (s) => s.put(p)); },
    // One transaction, so no tap can slip in between looking and deleting.
    remove: async (id, queuedAt) => {
      await tx('readwrite', (s) => {
        const req = s.get(id);
        req.onsuccess = () => { if (req.result?.queued_at === queuedAt) s.delete(id); };
        return req;
      });
    },
  };
}

export class Outbox {
  private flushing: Promise<number> | null = null;
  private lastQueued = 0;
  constructor(private store: OutboxStore, private send: Sender, private onChange: (n: number) => void = () => {}) {}

  async enqueue(p: Omit<PendingLog, 'queued_at'>) {
    // Never the same moment twice, so a newer tap can always be told apart.
    this.lastQueued = Math.max(Date.now(), this.lastQueued + 1);
    await this.store.put({ ...p, queued_at: this.lastQueued });
    this.onChange((await this.store.all()).length);
    void this.flush();
  }

  /** Forgets everything queued: its account is gone. */
  async clear() {
    for (const p of await this.store.all()) await this.store.remove(p.week_item_id, p.queued_at);
    this.onChange(0);
  }

  async pending() {
    return this.store.all();
  }

  /** Sends everything queued, oldest first. Stops at the first failure (offline); returns how many remain.
   *  A flush requested while one is running runs once more afterwards, so new taps are never stranded. */
  flush(): Promise<number> {
    if (this.flushing) return this.flushing.then(() => this.flush());
    this.flushing = (async () => {
      try {
        const items = (await this.store.all()).sort((a, b) => a.queued_at - b.queued_at);
        for (const p of items) {
          try {
            await this.send(p);
          } catch {
            break;
          }
          // A newer tap for the same item may have arrived while sending; keep it.
          await this.store.remove(p.week_item_id, p.queued_at);
        }
        const left = (await this.store.all()).length;
        this.onChange(left);
        return left;
      } finally {
        this.flushing = null;
      }
    })();
    return this.flushing;
  }
}
