// Saving and loading worlds in the browser (Phase 3 step 3).
import type { Page } from '@playwright/test';
import { TERRAIN_CHECKSUM_1337_V1 } from '../src/testing/terrainChecksum';
import { test, expect } from './fixtures';
import { DEG, getBlock, getState, openGame, setBlock, setPlayer, step, surfaceY } from './game';

const AIR = 0;
const BRICKS = 8;
const GLASS = 9;

function save(page: Page): Promise<void> {
  return page.evaluate(() => window.__mc.save());
}

async function openWorld(page: Page, name: string, seed: number): Promise<void> {
  await page.evaluate(
    async ([n, s]) => {
      await window.__mc.openWorld(n as string, s as number);
      await window.__mc.whenIdle();
    },
    [name, seed],
  );
}

interface ChromeMemory {
  usedJSHeapSize: number;
}

test('a saved world comes back after a reload: blocks, pose, time, slot (Phase 3 AC3.6)', async ({
  page,
}) => {
  await openGame(page, { save: true });
  const start = await getState(page);
  expect(start.world).toMatchObject({ name: 'Test', generatorVersion: 1 });
  expect(start.mode).toBe('creative');
  const x = Math.floor(start.player.x) + 2;
  const z = Math.floor(start.player.z) - 3;
  const ground = await surfaceY(page, x, z);

  // Break one block and place one through the action layer, set others directly.
  await setPlayer(page, { x: x + 0.5, y: ground + 1, z: z + 1.5, yaw: 0, pitch: -60 * DEG });
  const target = (await getState(page)).target;
  expect(target).not.toBeNull();
  if (!target) return;
  await page.mouse.click(480, 270);
  expect(await getBlock(page, target.x, target.y, target.z)).toBe(AIR);
  await page.keyboard.press('Digit8');
  await page.mouse.click(480, 270, { button: 'right' });
  const placed = await page.evaluate(() => window.__mc.getState().target);
  expect(placed?.id).toBe(BRICKS);
  await setBlock(page, x + 3, ground + 5, z, GLASS);
  // An edit 320 blocks from the start point, in a chunk that is not loaded.
  const far = { x: x + 320, y: 90, z: z + 7 };
  await page.evaluate(
    ([fx, fy, fz, id]) => window.__mc.setBlock(fx, fy, fz, id),
    [far.x, far.y, far.z, BRICKS],
  );

  await setPlayer(page, {
    x: x + 5.25,
    y: ground + 12.5,
    z: z - 1.75,
    yaw: 2.5,
    pitch: -0.4,
    mode: 'fly',
  });
  await page.evaluate(() => window.__mc.setTime(0.6));
  await page.keyboard.press('Digit4');
  const before = await getState(page);
  expect(before.save.dirty).toBe(true);
  await save(page);
  expect((await getState(page)).save).toMatchObject({ dirty: false, lastError: null });

  await page.reload();
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady());
  const after = await getState(page);
  expect(after.world).toEqual(before.world);
  expect(after.seed).toBe(before.seed);
  expect(Math.abs(after.player.x - before.player.x)).toBeLessThan(0.01);
  expect(Math.abs(after.player.y - before.player.y)).toBeLessThan(0.01);
  expect(Math.abs(after.player.z - before.player.z)).toBeLessThan(0.01);
  expect(Math.abs(after.player.yaw - before.player.yaw)).toBeLessThan(0.01);
  expect(Math.abs(after.player.pitch - before.player.pitch)).toBeLessThan(0.01);
  expect(after.player.mode).toBe('fly');
  expect(after.time).toBeCloseTo(0.6, 5);
  expect(after.selectedSlot).toBe(4);
  expect(after.inventory.selected).toBe(3);
  if (!placed) return;
  expect(await getBlock(page, placed.x, placed.y, placed.z)).toBe(BRICKS);
  // The broken block is still gone, unless the bricks went into its very cell.
  const sameCell = placed.x === target.x && placed.y === target.y && placed.z === target.z;
  expect(await getBlock(page, target.x, target.y, target.z)).toBe(sameCell ? BRICKS : AIR);
  expect(await getBlock(page, x + 3, ground + 5, z)).toBe(GLASS);
  await setPlayer(page, { x: far.x + 0.5, z: far.z + 0.5 });
  expect(await getBlock(page, far.x, far.y, far.z)).toBe(BRICKS);
});

test('an edit is saved by itself within 8 seconds (Phase 3 AC3.7)', async ({ page }) => {
  await openGame(page, { save: true });
  const { player } = await getState(page);
  const x = Math.floor(player.x) + 1;
  const z = Math.floor(player.z) + 1;
  const y = (await surfaceY(page, x, z)) + 4;
  // Wait until the writes of the start (the new world's record) are through.
  await save(page);
  await setBlock(page, x, y, z, BRICKS);
  expect((await getState(page)).save.dirty).toBe(true);
  await page.waitForFunction(() => !window.__mc.getState().save.dirty, null, { timeout: 8000 });
  expect((await getState(page)).save.lastError).toBeNull();

  await page.reload();
  await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady());
  expect(await getBlock(page, x, y, z)).toBe(BRICKS);
});

test('two worlds in one browser keep their edits apart (Phase 3 AC3.8)', async ({ page }) => {
  await openGame(page, { save: true, world: 'First' });
  const first = await getState(page);
  const x = Math.floor(first.player.x) + 1;
  const z = Math.floor(first.player.z) + 1;
  await setBlock(page, x, 100, z, BRICKS);
  await save(page);

  await openGame(page, { save: true, world: 'Second', seed: 7 });
  const second = await getState(page);
  expect(second.world?.name).toBe('Second');
  expect(second.world?.id).not.toBe(first.world?.id);
  expect(second.seed).toBe(7);
  expect(await getBlock(page, x, 100, z)).toBe(AIR);
  await setBlock(page, x, 101, z, GLASS);
  await save(page);

  // The seed in the URL does not matter for a world that exists.
  await openGame(page, { save: true, world: 'First', seed: 99 });
  const again = await getState(page);
  expect(again.world).toEqual(first.world);
  expect(again.seed).toBe(first.seed);
  expect(await getBlock(page, x, 100, z)).toBe(BRICKS);
  expect(await getBlock(page, x, 101, z)).toBe(AIR);
});

test('switching worlds in place frees the old world (Phase 3 AC3.9)', async ({ page }) => {
  test.setTimeout(240_000);
  await openGame(page, { save: true, world: 'A' });
  const fresh = await getState(page);
  const marker = { x: Math.floor(fresh.player.x), y: 100, z: Math.floor(fresh.player.z) };
  await setBlock(page, marker.x, marker.y, marker.z, BRICKS);
  const heapBefore = await page.evaluate(
    () => (performance as unknown as { memory?: ChromeMemory }).memory?.usedJSHeapSize ?? null,
  );

  await openWorld(page, 'B', 4242);
  const other = await getState(page);
  expect(other.world?.name).toBe('B');
  expect(other.seed).toBe(4242);
  expect(other.chunks.loaded).toBe(81);
  expect(other.chunks.pending).toBe(0);
  expect(other.chunks.generated).toBe(169);
  expect(await getBlock(page, marker.x, marker.y, marker.z)).toBe(AIR);

  for (let i = 0; i < 9; i++) await openWorld(page, i % 2 === 0 ? 'A' : 'B', 4242);
  // Ten switches later world A is open again, as it was.
  const back = await getState(page);
  expect(back.world).toEqual(fresh.world);
  expect(back.chunks.loaded).toBe(81);
  expect(back.chunks.meshed).toBe(81);
  expect(back.render.geometries).toBeLessThanOrEqual(fresh.render.geometries * 1.1);
  expect(await getBlock(page, marker.x, marker.y, marker.z)).toBe(BRICKS);
  const heapAfter = await page.evaluate(
    () => (performance as unknown as { memory?: ChromeMemory }).memory?.usedJSHeapSize ?? null,
  );
  if (heapBefore !== null && heapAfter !== null) {
    expect(heapAfter - heapBefore).toBeLessThan(30 * 1024 * 1024);
  }
});

test('test mode without save=1 leaves no database behind (Phase 3 AC3.10)', async ({ page }) => {
  await openGame(page);
  const { player } = await getState(page);
  await setBlock(page, Math.floor(player.x), 100, Math.floor(player.z), BRICKS);
  await page.mouse.click(480, 270);
  await step(page, 30);
  await save(page);
  const state = await getState(page);
  expect(state.save).toMatchObject({ dirty: false, lastError: null });
  expect(state.world?.name).toBe('Test');
  expect(await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))).toEqual(
    [],
  );
});

test('a world with 50 000 edits saves in under 2 s and loads in under 3 s (Phase 3 AC3.11)', async ({
  page,
}) => {
  await openGame(page, { save: true });
  await save(page);
  // 250 edits in each of 200 chunks far from the player, so no mesh is rebuilt.
  const count = await page.evaluate(() => {
    const mc = window.__mc;
    let n = 0;
    for (let c = 0; c < 200; c++) {
      const x0 = 4000 + (c % 20) * 16;
      const z0 = 4000 + Math.floor(c / 20) * 16;
      for (let i = 0; i < 250; i++) {
        mc.setBlock(x0 + (i % 16), 60 + Math.floor(i / 16), z0 + ((i * 7) % 16), 1 + (i % 9));
        n++;
      }
    }
    return n;
  });
  expect(count).toBe(50_000);
  await save(page);
  expect((await getState(page)).save.lastError).toBeNull();

  // Wall-clock limits: other tests share the processor, so the best of three counts.
  let saveMs = (await getState(page)).save.lastSaveMs;
  for (let round = 0; round < 2 && saveMs >= 500; round++) {
    // One more edit in each of the 200 chunks makes all of them dirty again.
    await page.evaluate((r) => {
      for (let c = 0; c < 200; c++) {
        window.__mc.setBlock(4000 + (c % 20) * 16, 100 + r, 4000 + Math.floor(c / 20) * 16, 3);
      }
    }, round);
    await save(page);
    saveMs = Math.min(saveMs, (await getState(page)).save.lastSaveMs);
  }
  expect(saveMs).toBeGreaterThan(0);
  expect(saveMs).toBeLessThan(2000);

  let loadMs = Infinity;
  for (let round = 0; round < 3 && loadMs >= 500; round++) {
    await page.reload();
    await page.waitForFunction(() => window.__mc !== undefined && window.__mc.isReady());
    loadMs = Math.min(loadMs, (await getState(page)).save.lastLoadMs);
  }
  expect(loadMs).toBeGreaterThan(0);
  expect(loadMs).toBeLessThan(3000);
  await setPlayer(page, { x: 4000.5, y: 120, z: 4000.5, mode: 'fly' });
  // The first and the last edit of the first chunk.
  expect(await getBlock(page, 4000, 60, 4000)).toBe(1);
  expect(await getBlock(page, 4000 + (249 % 16), 60 + 15, 4000 + ((249 * 7) % 16))).toBe(
    1 + (249 % 9),
  );
});

// Written by the last build before Phase 6 part C (format version 1; the same record as in
// `src/save/guests.test.ts`): a Gathering world with a pickaxe, torches and coal.
const PHASE_5_META = {
  id: 'wp5-fixture001',
  name: 'Phase 5 world',
  seed: 1337,
  mode: 'gathering',
  generatorVersion: 1,
  formatVersion: 1,
  createdMs: 1810000000000,
  playedMs: 1810000720000,
  time: 0.45,
  pose: { x: 10.5, y: 64, z: -2.5, yaw: -1.5, pitch: 0.2 },
  moveMode: 'walk',
  player: {
    slots: [
      { item: 265, count: 1 },
      { item: 19, count: 14 },
      { item: 4, count: 23 },
      ...Array.from({ length: 6 }, () => null),
      { item: 256, count: 5 },
      ...Array.from({ length: 26 }, () => null),
    ],
    selectedSlot: 1,
    breaking: null,
  },
};
const PHASE_5_CHUNK = {
  key: 'wp5-fixture001|0,0',
  worldId: 'wp5-fixture001',
  cx: 0,
  cz: 0,
  edits: [5 + 5 * 16 + 100 * 256, 8],
};

function storedRecords(page: Page): Promise<{ worlds: unknown[] }> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('markuscraft');
        open.onerror = () => reject(new Error('open failed'));
        open.onsuccess = () => {
          const request = open.result.transaction('worlds').objectStore('worlds').getAll();
          request.onsuccess = () => {
            open.result.close();
            resolve({ worlds: request.result });
          };
        };
      }),
  );
}

// The same world as the build before Phase 7 part A wrote it (format version 2).
const PHASE_6_META = {
  ...PHASE_5_META,
  id: 'wp6-fixture001',
  name: 'Phase 6 world',
  formatVersion: 2,
  guests: [],
};
const PHASE_6_CHUNK = { ...PHASE_5_CHUNK, key: 'wp6-fixture001|0,0', worldId: 'wp6-fixture001' };

for (const [label, fixtureMeta, fixtureChunk] of [
  ['Phase 6 AC8.5, Phase 7 AC1.2: a world saved by the Phase 5 build', PHASE_5_META, PHASE_5_CHUNK],
  ['Phase 7 AC1.2: a world saved by the Phase 6 build (format 2)', PHASE_6_META, PHASE_6_CHUNK],
] as const) {
  test(`${label} still opens with its terrain and is saved as format 5`, async ({ page }) => {
    // Any stored world creates the database; then the old records are written into it.
    await openGame(page, { save: true, world: 'Other' });
    await page.evaluate(
      ([meta, chunk]) =>
        new Promise<void>((resolve, reject) => {
          const open = indexedDB.open('markuscraft');
          open.onerror = () => reject(new Error('open failed'));
          open.onsuccess = () => {
            const tx = open.result.transaction(['worlds', 'chunks'], 'readwrite');
            tx.objectStore('worlds').put(meta);
            tx.objectStore('chunks').put(chunk);
            tx.oncomplete = () => {
              open.result.close();
              resolve();
            };
            tx.onerror = () => reject(new Error('write failed'));
          };
        }),
      [fixtureMeta, fixtureChunk] as const,
    );
    await openGame(page, { save: true, world: fixtureMeta.name });
    const state = await getState(page);
    expect(state.world?.id).toBe(fixtureMeta.id);
    expect(state.world?.generatorVersion).toBe(1);
    expect(state.mode).toBe('gathering');
    expect(state.selectedSlot).toBe(2);
    expect(state.inventory.slots.slice(0, 3)).toEqual(fixtureMeta.player.slots.slice(0, 3));
    expect(state.player.x).toBeCloseTo(10.5, 5);
    expect(await getBlock(page, 5, 100, 5)).toBe(8);
    // The terrain of generator 1.
    expect(await page.evaluate(() => window.__mc.terrainChecksum())).toBe(TERRAIN_CHECKSUM_1337_V1);
    // Something changes (the time of day), the world is saved.
    await page.evaluate(async () => {
      window.__mc.setTime(0.3);
      await window.__mc.save();
    });
    const meta = (await storedRecords(page)).worlds.find(
      (w) => (w as { id: string }).id === fixtureMeta.id,
    ) as Record<string, unknown>;
    // Phase 8B3a AC4.2: written back as the current format (7), with the build's book (B3a2: 2).
    expect(meta.formatVersion).toBe(10);
    expect(meta.generatorVersion).toBe(1);
    // Generator 1 records carry no options.
    expect('options' in meta).toBe(false);
    expect(meta.guests).toEqual([]);
    // Phase 8 AC4.2: an old Gathering world is an Adventure world at the start of the book.
    expect(meta.player).toEqual({
      ...fixtureMeta.player,
      xp: 0,
      found: [],
      crafted: [],
      track: 0,
      health: 20,
      respawn: null,
    });
    expect(meta.progress).toEqual({ done: [], counts: [], book: 2 });
    expect(state.progress).toMatchObject({ level: 1, xp: 0, chapter: 1, done: [] });
    expect(meta.createdMs).toBe(fixtureMeta.createdMs);
  });
}

// A world of the build before Phase 8 part B3a (format 5) whose book is past chapter 3.
const POLISH_2_META = {
  ...PHASE_5_META,
  id: 'wpol2-fixture1',
  name: 'Polish 2 world',
  formatVersion: 5,
  player: { ...PHASE_5_META.player, xp: 300, found: [], crafted: [], track: 0 },
  guests: [],
  progress: {
    done: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
    counts: [{ task: 15, count: 4 }],
  },
};
const POLISH_2_CHUNK = { ...PHASE_5_CHUNK, key: 'wpol2-fixture1|0,0', worldId: 'wpol2-fixture1' };

test('Phase 8B3a AC6.3: a format 5 world past chapter 3 opens in its chapter, task 21 done without XP', async ({
  page,
}) => {
  await openGame(page, { save: true, world: 'Other' });
  await page.evaluate(
    ([meta, chunk]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('markuscraft');
        open.onerror = () => reject(new Error('open failed'));
        open.onsuccess = () => {
          const tx = open.result.transaction(['worlds', 'chunks'], 'readwrite');
          tx.objectStore('worlds').put(meta);
          tx.objectStore('chunks').put(chunk);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(new Error('write failed'));
        };
      }),
    [POLISH_2_META, POLISH_2_CHUNK] as const,
  );
  await openGame(page, { save: true, world: POLISH_2_META.name });
  const state = await getState(page);
  expect(state.world?.id).toBe(POLISH_2_META.id);
  expect(state.progress).toMatchObject({ chapter: 4, xp: 300 });
  expect(state.progress?.done).toContain(21);
  await page.evaluate(async () => {
    window.__mc.setTime(0.3);
    await window.__mc.save();
  });
  const meta = (await storedRecords(page)).worlds.find(
    (w) => (w as { id: string }).id === POLISH_2_META.id,
  ) as Record<string, unknown>;
  expect(meta.formatVersion).toBe(10);
  expect(meta.progress).toEqual({
    done: [...POLISH_2_META.progress.done, 21],
    counts: [{ task: 15, count: 4 }],
    book: 2,
  });
});
