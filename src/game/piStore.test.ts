import { describe, expect, it } from 'vitest';
import { sampleMeta } from '../testing/sampleWorld';
import { makePiHarness } from '../testing/piHarness';
import { describeStoreContract } from '../testing/storeContract';
import { PiStore, PiStoreError } from './piStore';
import { PI_KEEPALIVE_MAX_BYTES, STORAGE_CHUNKS_PER_REQUEST } from './config';

/** Locks the world on every create, as the shell will, so the contract can write. */
describeStoreContract('PiStore (real server)', async () => {
  const harness = await makePiHarness();
  const { store } = harness;
  const lockingStore = new Proxy(store, {
    get(target, prop) {
      if (prop === 'create')
        return async (meta: Parameters<PiStore['create']>[0]) => {
          await target.create(meta);
          await target.lock(meta.id);
        };
      const value = Reflect.get(target, prop, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  return { store: lockingStore, plantRaw: harness.plantRaw, dispose: harness.dispose };
});

interface Sent {
  url: string;
  init: RequestInit;
}

function fakeFetch(answer: (sent: Sent) => Response | Promise<Response>): {
  fetch: typeof fetch;
  sent: Sent[];
} {
  const sent: Sent[] = [];
  const fake = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const call = { url: String(input), init: init ?? {} };
    sent.push(call);
    return answer(call);
  }) as typeof fetch;
  return { fetch: fake, sent };
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status });

function storeWith(fetchImpl: typeof fetch, site: string | null = 'x', timeoutMs?: number) {
  return new PiStore({
    baseUrl: 'http://pi.test/api/storage/v1/',
    site,
    holder: () => 'holder-1234',
    fetch: fetchImpl,
    timeoutMs,
  });
}

async function reasonOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error instanceof PiStoreError ? error.reason : 'other';
  }
  return 'resolved';
}

describe('PiStore (Storage 1 AC-A3)', () => {
  it('a fetch that never answers is unreachable after the timeout', async () => {
    const { fetch: f } = fakeFetch(() => new Promise<Response>(() => undefined));
    expect(await reasonOf(storeWith(f, 'x', 20).list())).toBe('unreachable');
  });

  it('a rejected fetch is unreachable', async () => {
    const { fetch: f } = fakeFetch(() => Promise.reject(new TypeError('network')));
    expect(await reasonOf(storeWith(f).list())).toBe('unreachable');
  });

  it('a 500, junk JSON and a wrong shape are all server', async () => {
    expect(await reasonOf(storeWith(fakeFetch(() => json({ ok: false }, 500)).fetch).list())).toBe(
      'server',
    );
    expect(await reasonOf(storeWith(fakeFetch(() => new Response('<html>')).fetch).list())).toBe(
      'server',
    );
    expect(await reasonOf(storeWith(fakeFetch(() => json([1, 2])).fetch).list())).toBe('server');
    expect(await reasonOf(storeWith(fakeFetch(() => json({ ok: true })).fetch).list())).toBe(
      'server',
    );
    expect(
      await reasonOf(storeWith(fakeFetch(() => json({ ok: false, error: 'weird' })).fetch).list()),
    ).toBe('server');
  });

  it('sends X-MC-Site only when a site is set', async () => {
    const withSite = fakeFetch(() => json({ ok: true, worlds: [] }));
    await storeWith(withSite.fetch, 'abc').list();
    expect((withSite.sent[0].init.headers as Record<string, string>)['X-MC-Site']).toBe('abc');
    const without = fakeFetch(() => json({ ok: true, worlds: [] }));
    await storeWith(without.fetch, null).list();
    expect(without.sent[0].init.headers as Record<string, string>).not.toHaveProperty('X-MC-Site');
  });

  it('puts the lock headers on every write and refuses writes without a token', async () => {
    const f = fakeFetch((sent) =>
      sent.url.endsWith('/lock') ? json({ ok: true, token: 'token-abcdef' }) : json({ ok: true }),
    );
    const store = storeWith(f.fetch);
    const meta = sampleMeta({ id: 'a' });
    expect(await reasonOf(store.saveMeta(meta))).toBe('elsewhere');
    expect(
      await reasonOf(store.saveChunks('a', new Map([['0,0', new Map([[1, 1]])]]), ['0,0'])),
    ).toBe('elsewhere');
    expect(await reasonOf(store.delete('a'))).toBe('elsewhere');
    expect(f.sent).toHaveLength(0);

    expect(await store.lock('a')).toBe('held');
    await store.saveMeta(meta);
    await store.saveChunks('a', new Map([['0,0', new Map([[1, 1]])]]), ['0,0']);
    await store.delete('a');
    for (const sent of f.sent.slice(1)) {
      const headers = sent.init.headers as Record<string, string>;
      expect(headers['X-MC-Holder']).toBe('holder-1234');
      expect(headers['X-MC-Token']).toBe('token-abcdef');
    }
    expect(f.sent).toHaveLength(4);
    expect(store.holds('a')).toBe(false);
  });

  it('600 chunks go out as three requests; keepalive only on small bodies', async () => {
    const f = fakeFetch((sent) =>
      sent.url.endsWith('/lock') ? json({ ok: true, token: 'token-abcdef' }) : json({ ok: true }),
    );
    const store = storeWith(f.fetch);
    await store.lock('a');
    const edits = new Map<string, Map<number, number>>();
    for (let i = 0; i < 600; i++) edits.set(`${i},0`, new Map([[1, 1]]));
    await store.saveChunks('a', edits, edits.keys());
    const writes = f.sent.slice(1);
    expect(writes).toHaveLength(3);
    const counts = writes.map((w) => JSON.parse(String(w.init.body)).chunks.length);
    expect(counts).toEqual([STORAGE_CHUNKS_PER_REQUEST, STORAGE_CHUNKS_PER_REQUEST, 600 - 512]);

    // A request with a big body must not ask for keepalive.
    const big = new Map<string, Map<number, number>>();
    const cell = new Map<number, number>();
    for (let i = 0; i < 12000; i++) cell.set(i, 1);
    big.set('0,0', cell);
    f.sent.length = 0;
    await store.saveChunks('a', big, big.keys());
    expect(String(f.sent[0].init.body).length).toBeGreaterThan(PI_KEEPALIVE_MAX_BYTES);
    expect(f.sent[0].init.keepalive).toBeUndefined();
    expect(writes[0].init.keepalive).toBe(true);
    f.sent.length = 0;
    await store.saveChunks('a', new Map([['0,0', new Map([[1, 1]])]]), ['0,0']);
    expect(f.sent[0].init.keepalive).toBe(true);
  });

  it('encodes a write before its first await', async () => {
    const f = fakeFetch((sent) =>
      sent.url.endsWith('/lock') ? json({ ok: true, token: 'token-abcdef' }) : json({ ok: true }),
    );
    const store = storeWith(f.fetch);
    await store.lock('a');
    const cell = new Map([[1, 1]]);
    const pending = store.saveChunks('a', new Map([['0,0', cell]]), ['0,0']);
    cell.set(2, 2); // too late: the snapshot was taken
    await pending;
    const record = JSON.parse(String(f.sent[1].init.body)).chunks[0].record;
    expect(record.edits).toEqual([1, 1]);
  });

  it('heartbeat without a token is elsewhere; unlock never rejects and forgets the token', async () => {
    let fail = false;
    const f = fakeFetch((sent) => {
      if (fail) return Promise.reject(new TypeError('down'));
      return sent.url.endsWith('/lock')
        ? json({ ok: true, token: 'token-abcdef' })
        : json({ ok: true });
    });
    const store = storeWith(f.fetch);
    expect(await store.heartbeat('a')).toBe('elsewhere');
    await store.lock('a');
    expect(await store.heartbeat('a')).toBe('held');
    fail = true;
    expect(await reasonOf(store.heartbeat('a'))).toBe('unreachable');
    await store.unlock('a', true);
    expect(store.holds('a')).toBe(false);
    await store.unlock('a');
  });

  it('an elsewhere answer to a lock or heartbeat is reported and the token forgotten', async () => {
    let answer: unknown = { ok: true, token: 'token-abcdef' };
    const f = fakeFetch(() => json(answer));
    const store = storeWith(f.fetch);
    await store.lock('a');
    answer = { ok: false, error: 'elsewhere' };
    expect(await store.heartbeat('a')).toBe('elsewhere');
    expect(store.holds('a')).toBe(false);
    expect(await store.lock('a')).toBe('elsewhere');
    answer = { ok: false, error: 'notFound' };
    expect(await reasonOf(store.lock('a'))).toBe('notFound');
    answer = { ok: true };
    expect(await reasonOf(store.lock('a'))).toBe('server');
  });

  it('create reports exists and full; list reports a broken meta as damaged', async () => {
    let answer: unknown = { ok: false, error: 'exists' };
    const store = storeWith(fakeFetch(() => json(answer)).fetch);
    expect(await reasonOf(store.create(sampleMeta()))).toBe('exists');
    answer = { ok: false, error: 'full' };
    expect(await reasonOf(store.create(sampleMeta()))).toBe('full');
    answer = { ok: true, worlds: [{ id: 'a', meta: null }] };
    expect(await store.list()).toEqual([{ status: 'damaged', id: 'a', name: null }]);
    answer = { ok: true, worlds: [{ meta: {} }] };
    expect(await reasonOf(store.list())).toBe('server');
    answer = { ok: true, meta: {} };
    expect(await reasonOf(store.load('a'))).toBe('server');
    answer = { ok: false, error: 'notFound' };
    expect(await store.load('a')).toBeNull();
  });
});
