import { describe, expect, it } from 'vitest';
import { PiStore } from '../game/piStore';
import { makePiHarness } from '../testing/piHarness';
import { sampleMeta } from '../testing/sampleWorld';
import { describeStoreContract } from '../testing/storeContract';
import { RoutedStore } from './routedStore';
import { MemoryStore, type WorldStore } from './WorldStore';

describeStoreContract('RoutedStore (device + Pi, writing to the Pi)', async () => {
  const harness = await makePiHarness();
  const routed = new RoutedStore(new MemoryStore(), harness.store);
  const lockingStore: WorldStore = new Proxy(routed, {
    get(target, prop) {
      if (prop === 'create')
        return async (meta: Parameters<WorldStore['create']>[0]) => {
          await target.createAt('pi', meta);
          await harness.store.lock(meta.id);
        };
      const value = Reflect.get(target, prop, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  return { store: lockingStore, plantRaw: harness.plantRaw, dispose: harness.dispose };
});

describe('RoutedStore (Storage 1 AC-A4)', () => {
  it('a failing Pi list still lists the device worlds, with piFailed', async () => {
    const device = new MemoryStore();
    await device.create(sampleMeta({ id: 'd1' }));
    const pi = new PiStore({
      baseUrl: 'http://pi.test/api/storage/v1/',
      site: 's',
      holder: () => 'holder-1234',
      fetch: (async () => {
        throw new TypeError('down');
      }) as typeof fetch,
    });
    const routed = new RoutedStore(device, pi);
    const listed = await routed.listLocated();
    expect(listed.piFailed).toBe(true);
    expect(listed.entries.map((e) => [e.id, e.location])).toEqual([['d1', 'device']]);
    expect((await routed.list()).map((e) => e.id)).toEqual(['d1']);
  });

  it('routes every call by id, merges the order, and lists a duplicate id once', async () => {
    const harness = await makePiHarness();
    try {
      const device = new MemoryStore();
      const routed = new RoutedStore(device, harness.store);
      await routed.createAt('device', sampleMeta({ id: 'd1', playedMs: 1000 }));
      await routed.createAt('pi', sampleMeta({ id: 'p1', playedMs: 3000 }));
      await harness.store.lock('p1');
      await routed.create(sampleMeta({ id: 'd2', playedMs: 2000 }));
      // The same id on both sides.
      await device.create(sampleMeta({ id: 'p1', name: 'On the device', playedMs: 5000 }));

      const listed = await routed.listLocated();
      expect(listed.piFailed).toBe(false);
      expect(listed.entries.map((e) => [e.id, e.location])).toEqual([
        ['p1', 'device'],
        ['d2', 'device'],
        ['d1', 'device'],
      ]);
      await device.delete('p1');
      const again = await routed.listLocated();
      expect(again.entries.map((e) => [e.id, e.location])).toEqual([
        ['p1', 'pi'],
        ['d2', 'device'],
        ['d1', 'device'],
      ]);
      expect(routed.locationOf('p1')).toBe('pi');
      expect(routed.locationOf('d1')).toBe('device');
      expect(routed.locationOf('zzz')).toBeNull();

      await routed.saveMeta(sampleMeta({ id: 'p1', name: 'Renamed', playedMs: 3000 }));
      const piWorld = await harness.store.load('p1');
      expect(piWorld?.ok && piWorld.value.meta.name).toBe('Renamed');
      expect(device.worlds.has('p1')).toBe(false);

      await routed.delete('p1');
      expect(routed.locationOf('p1')).toBeNull();
      expect(await harness.store.load('p1')).toBeNull();
      await expect(routed.saveMeta(sampleMeta({ id: 'p1' }))).rejects.toThrow(/Unknown world/);
      await expect(routed.delete('nope')).rejects.toThrow(/Unknown world/);
      expect(await routed.load('nope')).toBeNull();
    } finally {
      await harness.dispose();
    }
  });

  it('without a Pi store, createAt pi rejects and nothing else changes', async () => {
    const routed = new RoutedStore(new MemoryStore(), null);
    await expect(routed.createAt('pi', sampleMeta({ id: 'a' }))).rejects.toThrow(/not offered/);
    await routed.create(sampleMeta({ id: 'b' }));
    expect(await routed.listLocated()).toMatchObject({ piFailed: false });
  });

  it('keeps the Pi routing when a later Pi list fails', async () => {
    const pi = new MemoryStore();
    await pi.create(sampleMeta({ id: 'p1' }));
    let down = false;
    const flaky: WorldStore = {
      list: async () => {
        if (down) throw new Error('down');
        return pi.list();
      },
      create: (meta) => pi.create(meta),
      load: (id) => pi.load(id),
      saveMeta: (meta) => pi.saveMeta(meta),
      saveChunks: (id, edits, keys, states) => pi.saveChunks(id, edits, keys, states),
      delete: (id) => pi.delete(id),
    };
    const routed = new RoutedStore(new MemoryStore(), flaky);
    await routed.listLocated();
    down = true;
    expect((await routed.listLocated()).piFailed).toBe(true);
    expect(routed.locationOf('p1')).toBe('pi');
    expect((await routed.load('p1'))?.ok).toBe(true);
  });
});
