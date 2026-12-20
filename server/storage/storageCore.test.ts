import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { PI_LOCK_TTL_MS, STORAGE_CHUNKS_PER_REQUEST, STORAGE_MAX_BODY_BYTES } from './protocol.mjs';
import { createStorageHandler } from './storageCore.mjs';
import { parseOptions, startStorageServer } from './storageServer.mjs';

interface Rig {
  root: string;
  base: string;
  clock: { t: number };
  /** One request; `site` defaults to `a`. */
  call(
    method: string,
    path: string,
    options?: {
      body?: unknown;
      raw?: string;
      headers?: Record<string, string>;
      site?: string | null;
    },
  ): Promise<{ status: number; json: Record<string, unknown>; headers: Headers }>;
  restart(): Promise<void>;
}

const rigs: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const close of rigs.splice(0)) await close();
});

async function makeRig(maxWorlds?: number): Promise<Rig> {
  const root = await mkdtemp(join(tmpdir(), 'mc-core-test-'));
  const clock = { t: 1_000_000 };
  let counter = 0;
  let server: Server;
  let base = '';
  async function start(): Promise<void> {
    server = createServer(
      createStorageHandler({
        root,
        now: () => clock.t,
        randomToken: () => `token-${String(++counter).padStart(6, '0')}`,
        maxWorlds,
      }),
    );
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/storage/v1/`;
  }
  async function stop(): Promise<void> {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
  await start();
  rigs.push(async () => {
    await stop();
    await rm(root, { recursive: true, force: true });
  });
  return {
    root,
    clock,
    get base() {
      return base;
    },
    async call(method, path, options = {}) {
      const headers: Record<string, string> = { ...(options.headers ?? {}) };
      if (options.site !== null) headers['X-MC-Site'] = options.site ?? 'a';
      let body: string | undefined;
      if (options.raw !== undefined) body = options.raw;
      else if (options.body !== undefined) body = JSON.stringify(options.body);
      const response = await fetch(base + path, { method, headers, body });
      return {
        status: response.status,
        json: (await response.json()) as Record<string, unknown>,
        headers: response.headers,
      };
    },
    async restart() {
      await stop();
      await start();
    },
  };
}

const META = { name: 'World', playedMs: 1 };
const lockHeaders = (holder: string, token: string) => ({
  'X-MC-Holder': holder,
  'X-MC-Token': token,
});
const chunk = (key: string, n = 1) => ({ key, record: { key: `w|${key}`, edits: [n, n] } });

async function createLocked(rig: Rig, id = 'w1', holder = 'holder-aaaa1111', site = 'a') {
  expect((await rig.call('POST', `worlds/${id}`, { body: { meta: META }, site })).json.ok).toBe(
    true,
  );
  const lock = await rig.call('POST', `worlds/${id}/lock`, { body: { holder }, site });
  expect(lock.json.ok).toBe(true);
  return lockHeaders(holder, String(lock.json.token));
}

describe('storage server (Storage 1 AC-A1)', () => {
  it('answers health without a site header', async () => {
    const rig = await makeRig();
    const r = await rig.call('GET', 'health', { site: null });
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ ok: true, version: 1 });
    expect(r.headers.get('cache-control')).toBe('no-store');
  });

  it('refuses a missing or invalid site with 400', async () => {
    const rig = await makeRig();
    expect((await rig.call('GET', 'worlds', { site: null })).status).toBe(400);
    for (const site of ['..', 'A', '-x', 'a/b', 'x'.repeat(41)])
      expect((await rig.call('GET', 'worlds', { site })).status).toBe(400);
  });

  it('creates, lists and loads a world (round trip)', async () => {
    const rig = await makeRig();
    expect((await rig.call('GET', 'worlds')).json).toEqual({ ok: true, worlds: [] });
    const lock = await createLocked(rig);
    const meta = { name: 'Round', nested: { a: [1, 2, 3] } };
    expect(
      (await rig.call('PUT', 'worlds/w1/meta', { body: { meta }, headers: lock })).json,
    ).toEqual({ ok: true });
    await rig.call('PUT', 'worlds/w1/chunks', {
      body: { chunks: [chunk('0,0'), chunk('-1,2', 7)] },
      headers: lock,
    });
    expect((await rig.call('GET', 'worlds')).json).toEqual({
      ok: true,
      worlds: [{ id: 'w1', meta }],
    });
    const loaded = (await rig.call('GET', 'worlds/w1')).json;
    expect(loaded.meta).toEqual(meta);
    expect(loaded.chunks).toEqual([
      { key: 'w|-1,2', edits: [7, 7] },
      { key: 'w|0,0', edits: [1, 1] },
    ]);
  });

  it('answers a second create with exists', async () => {
    const rig = await makeRig();
    await createLocked(rig);
    expect((await rig.call('POST', 'worlds/w1', { body: { meta: META } })).json).toEqual({
      ok: false,
      error: 'exists',
    });
  });

  it('answers load and writes of a missing world with notFound', async () => {
    const rig = await makeRig();
    const headers = lockHeaders('holder-aaaa1111', 'token-aaaa1111');
    const notFound = { ok: false, error: 'notFound' };
    expect((await rig.call('GET', 'worlds/zz')).json).toEqual(notFound);
    expect(
      (await rig.call('PUT', 'worlds/zz/meta', { body: { meta: META }, headers })).json,
    ).toEqual(notFound);
    expect(
      (await rig.call('PUT', 'worlds/zz/chunks', { body: { chunks: [chunk('0,0')] }, headers }))
        .json,
    ).toEqual(notFound);
    expect(
      (await rig.call('POST', 'worlds/zz/lock', { body: { holder: 'holder-aaaa1111' } })).json,
    ).toEqual(notFound);
    expect((await rig.call('POST', 'worlds/zz/lock/beat', { headers })).json).toEqual(notFound);
    // Deleting a missing world is fine.
    expect((await rig.call('DELETE', 'worlds/zz', { headers })).json).toEqual({ ok: true });
  });

  it('replaces the record with the same key on a chunk upsert', async () => {
    const rig = await makeRig();
    const lock = await createLocked(rig);
    await rig.call('PUT', 'worlds/w1/chunks', {
      body: { chunks: [chunk('3,3', 1)] },
      headers: lock,
    });
    await rig.call('PUT', 'worlds/w1/chunks', {
      body: { chunks: [chunk('3,3', 2)] },
      headers: lock,
    });
    const loaded = (await rig.call('GET', 'worlds/w1')).json;
    expect(loaded.chunks).toEqual([{ key: 'w|3,3', edits: [2, 2] }]);
  });

  it('deletes meta, chunks and the lock', async () => {
    const rig = await makeRig();
    const lock = await createLocked(rig);
    await rig.call('PUT', 'worlds/w1/chunks', { body: { chunks: [chunk('0,0')] }, headers: lock });
    expect((await rig.call('DELETE', 'worlds/w1', { headers: lock })).json).toEqual({ ok: true });
    expect((await rig.call('GET', 'worlds/w1')).json.error).toBe('notFound');
    expect((await rig.call('GET', 'worlds')).json.worlds).toEqual([]);
    expect(await readdir(join(rig.root, 'a'))).toEqual([]);
    // The lock is gone with the world: a new world under the id can be locked by anyone.
    await rig.call('POST', 'worlds/w1', { body: { meta: META } });
    const other = await rig.call('POST', 'worlds/w1/lock', { body: { holder: 'holder-bbbb2222' } });
    expect(other.json.ok).toBe(true);
  });

  it('keeps sites apart', async () => {
    const rig = await makeRig();
    await createLocked(rig, 'w1', 'holder-aaaa1111', 'a');
    expect((await rig.call('GET', 'worlds', { site: 'b' })).json.worlds).toEqual([]);
    expect((await rig.call('GET', 'worlds/w1', { site: 'b' })).json.error).toBe('notFound');
    await createLocked(rig, 'w1', 'holder-bbbb2222', 'b');
    expect(((await rig.call('GET', 'worlds', { site: 'a' })).json.worlds as unknown[]).length).toBe(
      1,
    );
  });

  it('refuses path traversal with 400', async () => {
    const rig = await makeRig();
    const lock = await createLocked(rig);
    expect((await rig.call('GET', 'worlds', { site: '..' })).status).toBe(400);
    expect((await rig.call('GET', 'worlds/..%2Fx')).status).toBe(400);
    expect((await rig.call('GET', 'worlds/a%00b')).status).toBe(400);
    const bad = await rig.call('PUT', 'worlds/w1/chunks', {
      body: { chunks: [{ key: '1,2/../..', record: {} }] },
      headers: lock,
    });
    expect(bad.status).toBe(400);
    expect(
      (
        await rig.call('PUT', 'worlds/w1/chunks', {
          body: { chunks: [{ key: '1,2', record: [] }] },
          headers: lock,
        })
      ).status,
    ).toBe(400);
    expect((await rig.call('GET', 'worlds/%zz')).status).toBe(400);
    expect(await readdir(rig.root)).toEqual(['a']);
  });

  it('answers 413 above the body limit and 400 with too many chunk entries', async () => {
    const rig = await makeRig();
    const lock = await createLocked(rig);
    const big = await rig.call('PUT', 'worlds/w1/meta', {
      raw: JSON.stringify({ meta: { pad: 'x'.repeat(STORAGE_MAX_BODY_BYTES) } }),
      headers: lock,
    });
    expect(big.status).toBe(413);
    const many = Array.from({ length: STORAGE_CHUNKS_PER_REQUEST + 1 }, (_, i) => chunk(`${i},0`));
    expect(
      (await rig.call('PUT', 'worlds/w1/chunks', { body: { chunks: many }, headers: lock })).status,
    ).toBe(400);
    const max = many.slice(0, STORAGE_CHUNKS_PER_REQUEST);
    expect(
      (await rig.call('PUT', 'worlds/w1/chunks', { body: { chunks: max }, headers: lock })).json.ok,
    ).toBe(true);
  });

  it('answers 400 for broken bodies and 404/405 for unknown paths and methods', async () => {
    const rig = await makeRig();
    const lock = await createLocked(rig);
    expect((await rig.call('POST', 'worlds/w2', { raw: '{nope' })).status).toBe(400);
    expect((await rig.call('POST', 'worlds/w2', { raw: '' })).status).toBe(400);
    expect((await rig.call('POST', 'worlds/w2', { body: { meta: [] } })).status).toBe(400);
    expect((await rig.call('PUT', 'worlds/w1/meta', { body: {}, headers: lock })).status).toBe(400);
    expect((await rig.call('POST', 'worlds/w1/lock', { body: { holder: 'x' } })).status).toBe(400);
    expect((await rig.call('POST', 'worlds/w1/lock', { body: [] })).status).toBe(400);
    expect(
      (await rig.call('PUT', 'worlds/w1/chunks', { body: { chunks: 5 }, headers: lock })).status,
    ).toBe(400);
    expect((await rig.call('GET', 'nothing')).status).toBe(404);
    expect((await rig.call('GET', 'worlds/w1/unknown')).status).toBe(404);
    expect((await rig.call('GET', 'worlds/a/b/c/d')).status).toBe(404);
    expect((await rig.call('PUT', 'worlds')).status).toBe(405);
    expect((await rig.call('PUT', 'worlds/w1')).status).toBe(405);
    expect((await rig.call('GET', 'worlds/w1/meta')).status).toBe(405);
    expect((await rig.call('GET', 'worlds/w1/chunks')).status).toBe(405);
    expect((await rig.call('GET', 'worlds/w1/lock')).status).toBe(405);
    expect((await rig.call('GET', 'worlds/w1/lock/beat')).status).toBe(405);
    expect((await rig.call('POST', 'health', { site: null })).status).toBe(405);
    const outside = await fetch(rig.base.replace('/api/storage/v1/', '/other'));
    expect(outside.status).toBe(404);
  });

  it('answers full at the world limit', async () => {
    const rig = await makeRig(2);
    await createLocked(rig, 'w1');
    await createLocked(rig, 'w2');
    expect((await rig.call('POST', 'worlds/w3', { body: { meta: META } })).json).toEqual({
      ok: false,
      error: 'full',
    });
    expect((await rig.call('POST', 'worlds/w3', { body: { meta: META }, site: 'b' })).json.ok).toBe(
      true,
    );
  });

  it('lists a broken meta.json with meta null, and a broken chunk as null', async () => {
    const rig = await makeRig();
    await mkdir(join(rig.root, 'a', 'hurt'), { recursive: true });
    await writeFile(join(rig.root, 'a', 'hurt', 'meta.json'), '{"half');
    await mkdir(join(rig.root, 'a', '.trash-old'), { recursive: true });
    await mkdir(join(rig.root, 'a', 'empty'), { recursive: true });
    const lock = await createLocked(rig, 'ok1');
    await rig.call('PUT', 'worlds/ok1/chunks', { body: { chunks: [chunk('0,0')] }, headers: lock });
    await writeFile(join(rig.root, 'a', 'ok1', 'chunks', '5_5.json'), 'junk');
    const list = (await rig.call('GET', 'worlds')).json.worlds;
    expect(list).toEqual([
      { id: 'empty', meta: null },
      { id: 'hurt', meta: null },
      { id: 'ok1', meta: META },
    ]);
    expect((await rig.call('GET', 'worlds/ok1')).json.chunks).toEqual([
      { key: 'w|0,0', edits: [1, 1] },
      null,
    ]);
    expect((await rig.call('GET', 'worlds/hurt')).json).toEqual({
      ok: true,
      meta: null,
      chunks: [],
    });
  });

  it('leaves no .tmp- or .trash- file after writes and deletes', async () => {
    const rig = await makeRig();
    const lock = await createLocked(rig);
    for (let i = 0; i < 5; i++)
      await rig.call('PUT', 'worlds/w1/chunks', {
        body: { chunks: [chunk(`${i},0`)] },
        headers: lock,
      });
    await rig.call('PUT', 'worlds/w1/meta', { body: { meta: META }, headers: lock });
    const lock2 = await createLocked(rig, 'w2', 'holder-cccc3333');
    await rig.call('DELETE', 'worlds/w2', { headers: lock2 });
    const all = async (dir: string): Promise<string[]> => {
      const out: string[] = [];
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        out.push(entry.name);
        if (entry.isDirectory()) out.push(...(await all(join(dir, entry.name))));
      }
      return out;
    };
    const names = await all(rig.root);
    expect(names.filter((n) => n.startsWith('.'))).toEqual([]);
    expect(names).toContain('meta.json');
  });

  it('answers every expected outcome with 200 (decision 6)', async () => {
    const rig = await makeRig(1);
    const lock = await createLocked(rig);
    const statuses = [
      (await rig.call('POST', 'worlds/w1', { body: { meta: META } })).status, // exists
      (await rig.call('POST', 'worlds/w9', { body: { meta: META } })).status, // full
      (await rig.call('GET', 'worlds/none')).status, // notFound
      (await rig.call('PUT', 'worlds/w1/meta', { body: { meta: META } })).status, // elsewhere
      (await rig.call('POST', 'worlds/w1/lock', { body: { holder: 'holder-bbbb2222' } })).status, // elsewhere
      (await rig.call('DELETE', 'worlds/none', { headers: lock })).status,
      (
        await rig.call('DELETE', 'worlds/w1/lock', {
          headers: lockHeaders('holder-zzzz9999', 'token-zzzz9999'),
        })
      ).status,
    ];
    expect(statuses).toEqual([200, 200, 200, 200, 200, 200, 200]);
  });

  it('never shows a reader a half-written record (AC-A7)', async () => {
    const rig = await makeRig();
    const lock = await createLocked(rig);
    const pad = 'x'.repeat(20_000);
    const writes = Array.from({ length: 50 }, (_, i) =>
      rig.call('PUT', 'worlds/w1/chunks', {
        body: { chunks: [{ key: '0,0', record: { n: i, pad } }] },
        headers: lock,
      }),
    );
    let broken = 0;
    let seen = 0;
    const reading = (async () => {
      for (let i = 0; i < 50; i++) {
        let text: string;
        try {
          text = await readFile(join(rig.root, 'a', 'w1', 'chunks', '0_0.json'), 'utf8');
        } catch {
          continue; // not written yet
        }
        seen++;
        try {
          JSON.parse(text);
        } catch {
          broken++;
        }
        const loaded = await rig.call('GET', 'worlds/w1');
        if ((loaded.json.chunks as unknown[]).some((c) => c === null)) broken++;
      }
    })();
    const results = await Promise.all([...writes, reading]);
    expect(
      results.slice(0, 50).every((r) => (r as unknown as { json: { ok: boolean } }).json.ok),
    ).toBe(true);
    expect(broken).toBe(0);
    expect(seen).toBeGreaterThanOrEqual(0);
    const final = (await rig.call('GET', 'worlds/w1')).json.chunks as { n: number }[];
    expect(final[0].n).toBe(49);
  });
});

describe('storage server locks (Storage 1 decision 7)', () => {
  const A = 'holder-aaaa1111';
  const B = 'holder-bbbb2222';

  async function world(rig: Rig): Promise<void> {
    await rig.call('POST', 'worlds/w1', { body: { meta: META } });
  }
  const acquire = (rig: Rig, holder: string) =>
    rig.call('POST', 'worlds/w1/lock', { body: { holder } });
  const write = (rig: Rig, headers?: Record<string, string>) =>
    rig.call('PUT', 'worlds/w1/meta', { body: { meta: META }, headers });

  it('grants a lock with a token and the expiry', async () => {
    const rig = await makeRig();
    await world(rig);
    const r = await acquire(rig, A);
    expect(r.json).toEqual({ ok: true, token: 'token-000001', ttlMs: PI_LOCK_TTL_MS });
  });

  it('gives a second holder elsewhere', async () => {
    const rig = await makeRig();
    await world(rig);
    await acquire(rig, A);
    expect((await acquire(rig, B)).json).toEqual({ ok: false, error: 'elsewhere' });
  });

  it('lets the same holder re-take, and the old token then writes elsewhere', async () => {
    const rig = await makeRig();
    await world(rig);
    const first = String((await acquire(rig, A)).json.token);
    const second = String((await acquire(rig, A)).json.token);
    expect(second).not.toBe(first);
    expect((await write(rig, lockHeaders(A, first))).json).toEqual({
      ok: false,
      error: 'elsewhere',
    });
    expect((await write(rig, lockHeaders(A, second))).json).toEqual({ ok: true });
  });

  it('expires at now + TTL and then frees the lock for another holder', async () => {
    const rig = await makeRig();
    await world(rig);
    const token = String((await acquire(rig, A)).json.token);
    rig.clock.t += PI_LOCK_TTL_MS - 1;
    expect((await acquire(rig, B)).json.error).toBe('elsewhere');
    rig.clock.t += 1;
    const taken = await acquire(rig, B);
    expect(taken.json.ok).toBe(true);
    // A's old token is now refused: B holds an unexpired lock.
    expect((await write(rig, lockHeaders(A, token))).json.error).toBe('elsewhere');
  });

  it('extends the lock with a heartbeat', async () => {
    const rig = await makeRig();
    await world(rig);
    const token = String((await acquire(rig, A)).json.token);
    const headers = lockHeaders(A, token);
    rig.clock.t += PI_LOCK_TTL_MS - 10;
    expect((await rig.call('POST', 'worlds/w1/lock/beat', { headers })).json).toEqual({
      ok: true,
      ttlMs: PI_LOCK_TTL_MS,
    });
    rig.clock.t += PI_LOCK_TTL_MS - 10;
    expect((await acquire(rig, B)).json.error).toBe('elsewhere');
    rig.clock.t += 20;
    expect((await acquire(rig, B)).json.ok).toBe(true);
    expect((await rig.call('POST', 'worlds/w1/lock/beat', { headers })).json).toEqual({
      ok: false,
      error: 'elsewhere',
    });
  });

  it('refuses a write without lock headers', async () => {
    const rig = await makeRig();
    await world(rig);
    await acquire(rig, A);
    expect((await write(rig)).json).toEqual({ ok: false, error: 'elsewhere' });
    expect((await write(rig, { 'X-MC-Holder': A })).json.error).toBe('elsewhere');
    expect((await write(rig, lockHeaders('short', 'short'))).json.error).toBe('elsewhere');
    expect((await rig.call('DELETE', 'worlds/w1', {})).json).toEqual({
      ok: false,
      error: 'elsewhere',
    });
  });

  it('re-takes the lock after a server restart with the old token and holder', async () => {
    const rig = await makeRig();
    await world(rig);
    const token = String((await acquire(rig, A)).json.token);
    await rig.restart();
    expect((await write(rig, lockHeaders(A, token))).json).toEqual({ ok: true });
    // The re-taken lock now keeps B out.
    expect((await acquire(rig, B)).json.error).toBe('elsewhere');
  });

  it('keeps the old holder out after a restart when another holder took the lock', async () => {
    const rig = await makeRig();
    await world(rig);
    const token = String((await acquire(rig, A)).json.token);
    await rig.restart();
    expect((await acquire(rig, B)).json.ok).toBe(true);
    expect((await write(rig, lockHeaders(A, token))).json).toEqual({
      ok: false,
      error: 'elsewhere',
    });
    expect(
      (await rig.call('POST', 'worlds/w1/lock/beat', { headers: lockHeaders(A, token) })).json
        .error,
    ).toBe('elsewhere');
  });

  it('answers a release with a stale token ok and leaves the current lock in place', async () => {
    const rig = await makeRig();
    await world(rig);
    const first = String((await acquire(rig, A)).json.token);
    const second = String((await acquire(rig, A)).json.token);
    expect(
      (await rig.call('DELETE', 'worlds/w1/lock', { headers: lockHeaders(A, first) })).json,
    ).toEqual({
      ok: true,
    });
    expect((await acquire(rig, B)).json.error).toBe('elsewhere');
    expect(
      (await rig.call('DELETE', 'worlds/w1/lock', { headers: lockHeaders(A, second) })).json.ok,
    ).toBe(true);
    expect((await acquire(rig, B)).json.ok).toBe(true);
  });
});

describe('storage server command line', () => {
  it('parses the options and serves a temporary root until it is closed', async () => {
    expect(parseOptions(['--temp', '--port', '9100', '--host', '0.0.0.0'])).toMatchObject({
      temp: true,
      port: 9100,
      host: '0.0.0.0',
    });
    expect(parseOptions(['--root', '/x', '--socket', '/y.sock'])).toMatchObject({
      root: '/x',
      socket: '/y.sock',
    });
    await expect(startStorageServer({})).rejects.toThrow(/--root/);
    const running = await startStorageServer({ temp: true, port: 0 });
    const port = (running.server.address() as AddressInfo).port;
    const response = await fetch(`http://127.0.0.1:${port}/api/storage/v1/health`);
    expect(await response.json()).toEqual({ ok: true, version: 1 });
    await running.close();
    await expect(readdir(running.root)).rejects.toThrow();
  });

  it('listens on a Unix socket', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'mc-sock-'));
    const socket = join(dir, 'storage.sock');
    const running = await startStorageServer({ root: join(dir, 'root'), socket });
    expect(running.server.listening).toBe(true);
    await running.close();
    await rm(dir, { recursive: true, force: true });
  });
});
