import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { Outbox, idbStore, type PendingLog } from '../src/lib/outbox.ts';

const entry = (id: string, rpe = 7) => ({ week_item_id: id, done: true, rpe, note: null, flexibility: null, actual: {} });

describe('outbox (D14)', () => {
  it('offline tap → stays queued; reconnect → sent once and removed', async () => {
    let online = false;
    const server = new Map<string, PendingLog>();
    const sends: string[] = [];
    const ob = new Outbox(idbStore(indexedDB, 'ob-1'), async (p) => {
      if (!online) throw new Error('offline');
      sends.push(p.week_item_id);
      server.set(p.week_item_id, p); // upsert on week_item_id
    });
    await ob.enqueue(entry('a'));
    expect(await ob.flush()).toBe(1);
    expect(server.size).toBe(0);

    online = true;
    expect(await ob.flush()).toBe(0);
    expect(server.size).toBe(1);
    expect(sends).toEqual(['a']);
  });

  it('a newer tap on the same item replaces the queued one', async () => {
    const server = new Map<string, PendingLog>();
    let online = false;
    const ob = new Outbox(idbStore(indexedDB, 'ob-2'), async (p) => {
      if (!online) throw new Error('offline');
      server.set(p.week_item_id, p);
    });
    await ob.enqueue(entry('a', 6));
    await ob.enqueue(entry('a', 9));
    expect((await ob.pending()).length).toBe(1);
    online = true;
    await ob.flush();
    expect(server.get('a')?.rpe).toBe(9);
  });

  it('a tap just as the sent one is taken off the queue isn’t lost', async () => {
    const server = new Map<string, PendingLog>(), store = idbStore(indexedDB, 'ob-race');
    let late: Promise<void> | null = null;
    const ob: Outbox = new Outbox({ ...store, remove: async (...args) => {
      if (!late) await (late = ob.enqueue(entry('a', 7))); // at the worst moment
      await store.remove(...args);
    } }, async (p) => void server.set(p.week_item_id, p));
    await ob.enqueue(entry('a', 8));
    await expect.poll(() => server.get('a')?.rpe).toBe(7);
    await expect.poll(async () => (await ob.pending()).length).toBe(0);
  });

  it('repeated send of the same log is still one row', async () => {
    const server = new Map<string, PendingLog>();
    let calls = 0;
    const ob = new Outbox(idbStore(indexedDB, 'ob-3'), async (p) => {
      calls++;
      server.set(p.week_item_id, p); // upsert on week_item_id
      if (calls === 1) throw new Error('timeout after write'); // server got it, client didn't hear back
    });
    await ob.enqueue(entry('b'));
    await ob.flush();
    expect(calls).toBe(2); // resent
    expect(server.size).toBe(1); // still one row
    expect((await ob.pending()).length).toBe(0);
  });

  it('reports the pending count', async () => {
    const counts: number[] = [];
    const ob = new Outbox(idbStore(indexedDB, 'ob-4'), async () => { throw new Error('offline'); }, (n) => counts.push(n));
    await ob.enqueue(entry('a'));
    await ob.enqueue(entry('b'));
    await ob.flush();
    expect(counts.at(-1)).toBe(2);
  });
});
