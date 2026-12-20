// Storage 1 AC-B5 and AC-B6: nothing is lost across a Pi outage; a lost lock stops the writes.
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createStorageHandler } from '../../server/storage/storageCore.mjs';
import type { WorldEdits } from '../save/saveFormat';
import { sampleMeta } from '../testing/sampleWorld';
import { PI_LOCK_TTL_MS } from './config';
import { Autosave } from './autosave';
import { PiStore, PiStoreError } from './piStore';
import { TEXT_SAVE_ELSEWHERE, TEXT_SAVE_PI_UNREACHABLE, saveProblem } from './saveProblem';

const cleanups: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup();
});

async function startServer(root: string, port: number, now: () => number = Date.now) {
  const server = createServer(createStorageHandler({ root, now }));
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  const actual = (server.address() as AddressInfo).port;
  const stop = async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  };
  return { port: actual, stop };
}

function storeFor(port: number, holder: string, timeoutMs = 2000): PiStore {
  return new PiStore({
    baseUrl: `http://127.0.0.1:${port}/api/storage/v1/`,
    site: 'offline',
    holder: () => holder,
    fetch,
    timeoutMs,
  });
}

describe('a Pi outage loses nothing (AC-B5)', () => {
  it('keeps everything dirty while the server is away and writes it when it is back', async () => {
    const root = await mkdtemp(join(tmpdir(), 'mc-offline-'));
    cleanups.push(() => rm(root, { recursive: true, force: true }));
    let server = await startServer(root, 0);
    const port = server.port;
    const store = storeFor(port, 'holder-offline-1');
    const meta = sampleMeta({ id: 'w1' });
    await store.create(meta);
    expect(await store.lock('w1')).toBe('held');

    const edits: WorldEdits = new Map([
      ['0,0', new Map([[5, 3]])],
      ['1,0', new Map([[6, 4]])],
      ['0,1', new Map([[7, 5]])],
    ]);
    const autosave = new Autosave(async (batch) => {
      const chunks = store.saveChunks('w1', edits, batch.chunks);
      const record = batch.meta ? store.saveMeta(meta) : Promise.resolve();
      await Promise.all([chunks, record]);
    }, 1000);
    for (const key of edits.keys()) autosave.markChunk(key, 0);
    autosave.markMeta(0);

    await server.stop();
    autosave.tick(1000);
    await autosave.flush(1000).catch(() => undefined);
    expect(autosave.dirty).toBe(true);
    expect(autosave.lastFailure).toBeInstanceOf(PiStoreError);
    expect(saveProblem(autosave.lastFailure, 'held', 'other')).toBe(TEXT_SAVE_PI_UNREACHABLE);
    autosave.tick(2000);
    await autosave.flush(2000);
    expect(autosave.dirty).toBe(true);

    // The same root, the same port; the lock lives in memory only, so the write re-takes it.
    server = await startServer(root, port);
    cleanups.push(server.stop);
    autosave.tick(3000);
    await autosave.flush(3000);
    expect(autosave.lastFailure).toBeNull();
    expect(autosave.dirty).toBe(false);
    const loaded = await store.load('w1');
    expect(loaded?.ok && loaded.value.edits).toEqual(edits);
  });
});

describe('a lock lost to another device (AC-B6)', () => {
  it('stops the first device writing and names the problem', async () => {
    const root = await mkdtemp(join(tmpdir(), 'mc-lost-'));
    cleanups.push(() => rm(root, { recursive: true, force: true }));
    let clock = 1_000_000;
    const server = await startServer(root, 0, () => clock);
    cleanups.push(server.stop);
    const first = storeFor(server.port, 'holder-device-a');
    const second = storeFor(server.port, 'holder-device-b');
    await first.create(sampleMeta({ id: 'w2' }));
    expect(await first.lock('w2')).toBe('held');
    expect(await second.lock('w2')).toBe('elsewhere');

    clock += PI_LOCK_TTL_MS + 1;
    expect(await second.lock('w2')).toBe('held');
    const edits: WorldEdits = new Map([['0,0', new Map([[1, 2]])]]);
    const autosave = new Autosave(async (batch) => {
      await first.saveChunks('w2', edits, batch.chunks);
    }, 1000);
    autosave.markChunk('0,0', 0);
    await autosave.flush(0);
    expect(autosave.dirty).toBe(true);
    expect(saveProblem(autosave.lastFailure, 'held', 'other')).toBe(TEXT_SAVE_ELSEWHERE);
    // The device that lost the lock never overwrote the world.
    const loaded = await second.load('w2');
    expect(loaded?.ok && loaded.value.edits.size).toBe(0);
  });
});
