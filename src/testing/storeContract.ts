// Test helper: the one contract every WorldStore must keep (Storage 1, A6).
import { describe, expect, it } from 'vitest';
import type { WorldStore } from '../save/WorldStore';
import type { WorldEdits } from '../save/saveFormat';
import { type ChestState, type WorldStates, emptyChest } from '../world/blockState';
import { Block } from '../world/blocks';
import { sampleMeta } from './sampleWorld';

export interface StoreHarness {
  store: WorldStore;
  /** Puts a raw (maybe damaged) world record into the store, as an old build might have. */
  plantRaw(id: string, raw: unknown): Promise<void>;
  dispose(): Promise<void>;
}

function editsOf(...chunks: [string, [number, number][]][]): WorldEdits {
  return new Map(chunks.map(([key, pairs]) => [key, new Map(pairs)]));
}

function chestOf(stacks: Record<number, { item: number; count: number }>): ChestState {
  const slots = [...emptyChest().slots];
  for (const [slot, stack] of Object.entries(stacks)) slots[Number(slot)] = stack;
  return { ...emptyChest(), slots };
}

export function describeStoreContract(
  name: string,
  makeHarness: () => Promise<StoreHarness>,
): void {
  describe(`${name}: the store contract (Storage 1 A6)`, () => {
    async function withStore(run: (h: StoreHarness) => Promise<void>): Promise<void> {
      const harness = await makeHarness();
      try {
        await run(harness);
      } finally {
        await harness.dispose();
      }
    }

    it('an empty store lists nothing', () =>
      withStore(async ({ store }) => {
        expect(await store.list()).toEqual([]);
      }));

    it('create then list gives one ok entry with the same meta', () =>
      withStore(async ({ store }) => {
        const meta = sampleMeta({ id: 'a', name: 'First' });
        await store.create(meta);
        expect(await store.list()).toEqual([{ status: 'ok', id: 'a', meta }]);
      }));

    it('create of an existing id rejects', () =>
      withStore(async ({ store }) => {
        await store.create(sampleMeta({ id: 'a' }));
        await expect(store.create(sampleMeta({ id: 'a' }))).rejects.toThrow(/exists/);
      }));

    it('load of an unknown id gives null', () =>
      withStore(async ({ store }) => {
        expect(await store.load('nope')).toBeNull();
      }));

    it('saveChunks then load gives back the same edits and block states', () =>
      withStore(async ({ store }) => {
        await store.create(sampleMeta({ id: 'a' }));
        const edits = editsOf(['0,0', [[5, 3]]], ['1,-2', [[9, 8]]]);
        const chest = chestOf({
          0: { item: Block.STONE, count: 64 },
          3: { item: Block.DIRT, count: 5 },
        });
        const states: WorldStates = new Map([['1,-2', new Map([[7, chest]])]]);
        await store.saveChunks('a', edits, ['0,0', '1,-2'], states);
        const loaded = await store.load('a');
        expect(loaded?.ok && loaded.value.edits).toEqual(edits);
        expect(loaded?.ok && loaded.value.states).toEqual(states);
      }));

    it('a key named in saveChunks with no edits and no states clears that chunk on load', () =>
      withStore(async ({ store }) => {
        await store.create(sampleMeta({ id: 'a' }));
        const edits = editsOf(['0,0', [[5, 3]]], ['2,2', [[1, 1]]]);
        await store.saveChunks('a', edits, ['0,0', '2,2']);
        await store.saveChunks('a', new Map(), ['0,0']);
        const loaded = await store.load('a');
        expect(loaded?.ok && [...loaded.value.edits.keys()]).toEqual(['2,2']);
      }));

    it('saveMeta changes what load and list return', () =>
      withStore(async ({ store }) => {
        const meta = sampleMeta({ id: 'a' });
        await store.create(meta);
        const changed = { ...meta, name: 'Renamed', playedMs: meta.playedMs + 5, time: 0.75 };
        await store.saveMeta(changed);
        const loaded = await store.load('a');
        expect(loaded?.ok && loaded.value.meta).toEqual(changed);
        expect(await store.list()).toEqual([{ status: 'ok', id: 'a', meta: changed }]);
      }));

    it('delete removes the world and its chunks, and other worlds stay', () =>
      withStore(async ({ store }) => {
        await store.create(sampleMeta({ id: 'a' }));
        await store.create(sampleMeta({ id: 'b' }));
        await store.saveChunks('a', editsOf(['0,0', [[1, 1]]]), ['0,0']);
        await store.saveChunks('b', editsOf(['0,0', [[1, 2]]]), ['0,0']);
        await store.delete('a');
        expect(await store.load('a')).toBeNull();
        expect((await store.list()).map((e) => e.id)).toEqual(['b']);
        const b = await store.load('b');
        expect(b?.ok && b.value.edits.get('0,0')?.get(1)).toBe(2);
        // A new world under the old id starts without the old chunks.
        await store.create(sampleMeta({ id: 'a' }));
        const again = await store.load('a');
        expect(again?.ok && again.value.edits.size).toBe(0);
      }));

    it('list order: the more recently played first, a damaged record last', () =>
      withStore(async ({ store, plantRaw }) => {
        await store.create(sampleMeta({ id: 'old', playedMs: 1000 }));
        await store.create(sampleMeta({ id: 'new', playedMs: 2000 }));
        await plantRaw('broken', { id: 'broken', name: 'Hurt', formatVersion: 'junk' });
        const list = await store.list();
        expect(list.map((e) => e.id)).toEqual(['new', 'old', 'broken']);
        expect(list[2]).toMatchObject({ status: 'damaged' });
      }));

    it('what load returns may be changed by the caller without changing the store', () =>
      withStore(async ({ store }) => {
        await store.create(sampleMeta({ id: 'a' }));
        await store.saveChunks('a', editsOf(['0,0', [[5, 3]]]), ['0,0']);
        const first = await store.load('a');
        if (first?.ok) {
          first.value.edits.get('0,0')?.set(1, 1);
          first.value.meta.name = 'Changed';
        }
        const second = await store.load('a');
        expect(second?.ok && second.value.edits.get('0,0')?.size).toBe(1);
        expect(second?.ok && second.value.meta.name).toBe('My world');
      }));

    it('an unknown item id in a chest loads (the world is not damaged)', () =>
      withStore(async ({ store }) => {
        await store.create(sampleMeta({ id: 'a' }));
        const chest = chestOf({ 26: { item: 9999, count: 1 } });
        await store.saveChunks('a', new Map(), ['0,0'], new Map([['0,0', new Map([[7, chest]])]]));
        const loaded = await store.load('a');
        expect(loaded?.ok).toBe(true);
        expect(loaded?.ok && loaded.value.states.get('0,0')?.get(7)).toEqual(chest);
      }));
  });
}
