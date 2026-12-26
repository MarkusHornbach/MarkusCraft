// Story 3 A5: worlds of the first half, saved by the build of version 1, opened in a build with one more chapter (`testing/nextHalf.ts`).
import { beforeAll, describe, expect, it } from 'vitest';
import type { PlayerRecord } from '../actions/playerRecord';
import { countItems } from '../items/inventory';
import { Item } from '../items/items';
import { RECIPES } from '../items/recipes';
import { guideAfter } from '../progress/guide';
import { openChapter, recipeUnlocked } from '../progress/progress';
import { encodeChunks, encodeMeta } from '../save/saveFormat';
import { FIRM, NEXT_CHAPTER, NEXT_HALF, NEXT_READ, NEXT_TASK, SHAFT } from '../testing/nextHalf';
import type { OldWorldId, StoredWorld } from '../testing/oldWorlds';
import {
  countEverywhere,
  decoded,
  homeOf,
  openOld,
  startOf,
  tableOf,
  wakesAtFire,
} from '../testing/openOld';
import { Rig } from '../testing/netRig';
import chapter4 from '../testing/saved/chapter4.json';
import finished from '../testing/saved/finished.json';
import midnight from '../testing/saved/midnight.json';
import room from '../testing/saved/room.json';
import { Block, isSolid } from '../world/blocks';
import { layoutOf } from './baseLayout';
import { checkStory } from './check';
import { carriedOn } from './goesOn';
import { rehearse, storyTables } from './story';
import { STORY_3 } from './story3/story3';

const OLD = { finished, chapter4, midnight, room } as unknown as Record<OldWorldId, StoredWorld>;
const tables = storyTables(NEXT_HALF);

// Every world of this file is one of tomorrow's build.
beforeAll(() => rehearse(NEXT_HALF));

/** A stored world whose record was changed as a player might have left it. */
function changed(
  stored: StoredWorld,
  patch: (meta: ReturnType<typeof decoded>['meta']) => Partial<typeof meta>,
): StoredWorld {
  const { meta } = decoded(stored);
  return { ...stored, meta: encodeMeta({ ...meta, ...patch(meta) }) };
}

type Cell = readonly [number, number, number];
const poseAt = ([x, y, z]: Cell) => ({ x: x + 0.5, y, z: z + 0.5, yaw: 0.5, pitch: 0 });
const cellOf = (p: { x: number; y: number; z: number }): Cell => [
  Math.floor(p.x),
  Math.floor(p.y),
  Math.floor(p.z),
];

describe('a world goes on (A5)', () => {
  it('the rehearsal passes the check, and its shaft is open under the stones that are gone', () => {
    expect(checkStory(NEXT_HALF)).toEqual({ ok: true, errors: [], warnings: [] });
    const { block } = openOld(OLD.finished, NEXT_HALF);
    for (let y = SHAFT.floor + 1; y <= 55; y++)
      expect(block(SHAFT.x, y, SHAFT.z), `y ${y}`).toBe(Block.AIR);
    expect(isSolid(block(SHAFT.x, SHAFT.floor, SHAFT.z))).toBe(true);
  });

  it.each(['finished', 'chapter4', 'midnight', 'room'] as const)(
    'AC5.1: %s: the same table before and after the load',
    (id) => {
      const before = tableOf(OLD[id], NEXT_HALF);
      const opened = openOld(OLD[id], NEXT_HALF);
      const after = tableOf(opened.save(), NEXT_HALF);
      // Where the player stands, the first step may see a closed place of the map (in any build).
      const flags = after.flags?.filter((f) => before.flags?.includes(f) || !f.startsWith('seen.'));
      expect({ ...after, flags }).toEqual(before);
      expect(opened.world.verifyLight()).toBe(0);
      const { player, guests } = decoded(opened.save()).meta;
      for (const record of [player, ...guests.map((g) => g.record)])
        if (record.respawn)
          // At midnight the bowl is cold, before the load as after it.
          expect(wakesAtFire(record, opened.block)).toBe(id !== 'midnight');
    },
  );

  it.each(['finished', 'room'] as const)(
    'AC5.2: %s: chapter 8 is open, its page comes once, the old ending not again',
    (id) => {
      const opened = openOld(OLD[id], NEXT_HALF);
      expect(openChapter(opened.session.progress, tables)?.id).toBe(NEXT_CHAPTER);
      expect(opened.page).toEqual({ kind: 'chapter', chapter: NEXT_CHAPTER });
      expect(opened.outcomes).toEqual([]);
      // Saved once by this build: nothing is told again.
      const again = openOld(opened.save(), NEXT_HALF);
      expect([again.page, again.notices]).toEqual([null, []]);
    },
  );

  it.each(['chapter4', 'midnight'] as const)('AC5.2: %s: its own chapter stays open', (id) => {
    const opened = openOld(OLD[id], NEXT_HALF);
    const open = openChapter(decoded(OLD[id]).meta.progress, storyTables(STORY_3));
    expect(openChapter(opened.session.progress, tables)?.id).toBe(open?.id);
    expect(opened.page).toBeNull();
  });

  it('AC5.2: the new task can be done, and the new ending comes', () => {
    const opened = openOld(OLD.finished, NEXT_HALF);
    const { session, outcomes, pose, block, results } = opened;
    const [x, y, z] = layoutOf(NEXT_HALF).markers.get('delve.slate')?.from ?? [0, 0, 0];
    Object.assign(pose, { x: x + 0.5, y, z: z + 1.5 });
    block(x, y, z);
    const xp = session.record.xp;
    session.submit({ kind: 'read', x, y, z });
    expect(results).toEqual(['ok']);
    expect(session.flags.has(NEXT_READ)).toBe(true);
    expect(session.progress.done).toContain(NEXT_TASK);
    expect(session.record.xp).toBe(xp + 10);
    expect(openChapter(session.progress, tables)).toBeNull();
    expect(guideAfter(outcomes, session.progress, tables)).toEqual({ kind: 'ending' });
  });

  it('a new task whose flag was set long ago is done at the first step', () => {
    const early = changed(OLD.finished, (m) => ({ flags: [...(m.flags ?? []), NEXT_READ].sort() }));
    const opened = openOld(early, NEXT_HALF);
    expect(opened.session.progress.done).toContain(NEXT_TASK);
    expect(opened.page).toBeNull();
  });

  /** On the stones over the shaft, in the shaft's walls' ground, and in the closed court. */
  const GONE: readonly (readonly [string, Cell, Cell])[] = [
    ['on the stones over the shaft', [SHAFT.x, 56, SHAFT.z], FIRM.delve],
    ['at the edge of the shaft', [SHAFT.x - 2, 56, SHAFT.z + 2], FIRM.delve],
    ['on the stones of the court', [272, 58, -31], FIRM.court],
  ];

  it.each(GONE)('AC5.3: saved %s: everybody stands on firm ground, unhurt', (_name, cell, firm) => {
    const old = changed(OLD.room, (m) => ({
      pose: poseAt(cell),
      player: { ...m.player, respawn: cell },
      guests: m.guests.map((g) => ({
        ...g,
        pose: poseAt(cell),
        record: { ...g.record, respawn: cell },
      })),
    }));
    const opened = openOld(old, NEXT_HALF);
    const { meta } = decoded(opened.save());
    for (const p of [
      { pose: meta.pose, record: meta.player },
      ...meta.guests.map(({ pose, record }) => ({ pose, record })),
    ]) {
      const [x, y, z] = cellOf(p.pose);
      expect([x, y, z]).toEqual(firm);
      expect(p.pose.yaw).toBe(0.5);
      expect(isSolid(opened.block(x, y - 1, z))).toBe(true);
      expect([opened.block(x, y, z), opened.block(x, y + 1, z)]).toEqual([Block.AIR, Block.AIR]);
      // A waking place on ground that is gone is none: who dies wakes at the story's start.
      expect(p.record.respawn).toBeNull();
    }
    expect(meta.player.health).toBe(decoded(OLD.room).meta.player.health);
    const [x, y, z] = startOf(NEXT_HALF);
    expect(isSolid(opened.block(x, y - 1, z))).toBe(true);
    // Once: whoever climbs down later is not moved by the next load.
    const down = changed(opened.save(), () => ({
      pose: poseAt([SHAFT.x, SHAFT.floor + 1, SHAFT.z]),
    }));
    expect(openOld(down, NEXT_HALF).now().pose).toEqual(decoded(down).meta.pose);
  });

  it('AC5.3: a player one block beside it is not moved', () => {
    for (const cell of [
      [SHAFT.x + 3, 54, SHAFT.z],
      [SHAFT.x, 54, SHAFT.z + 3],
      FIRM.court,
    ] as const) {
      const old = changed(OLD.finished, () => ({ pose: poseAt(cell) }));
      expect(openOld(old, NEXT_HALF).now().pose).toEqual(poseAt(cell));
    }
  });

  it('AC5.3: at the edge, held up by the stones alone: moved too', () => {
    const [x, y, z] = [261.75, 57, -30.5];
    const old = changed(OLD.finished, () => ({ pose: { x, y, z, yaw: 0, pitch: 0 } }));
    expect(cellOf(openOld(old, NEXT_HALF).now().pose)).toEqual(FIRM.court);
  });

  it('AC5.3: where the players built or dug at the marker, one stands beside it, or in its column', () => {
    const [x, y, z] = FIRM.court;
    const near = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dz) => [x + dx, z + dz] as const));
    const at = (edits: readonly (readonly [number, number, number, number])[]) => {
      const opened = openOld(OLD.finished, NEXT_HALF);
      opened.block(x, y, z);
      for (const [bx, by, bz, id] of edits) opened.world.setBlock(bx, by, bz, id);
      const getBlock = opened.block;
      const meta = { ...opened.now(), pose: poseAt([272, 58, -31]) };
      const old = { ...meta, story: { id: 'story-3', version: 1, base: STORY_3.base } };
      const cell = cellOf(carriedOn(old, NEXT_HALF, { getBlock }).pose);
      expect(isSolid(getBlock(cell[0], cell[1] - 1, cell[2])), String(cell)).toBe(true);
      for (const up of [0, 1])
        expect(getBlock(cell[0], cell[1] + up, cell[2]), String(cell)).toBe(Block.AIR);
      return cell;
    };
    expect(at([])).toEqual([x, y, z]);
    // A pillar in the marker's cell; a wall over the whole place; a hole.
    const one = at([0, 1].map((up) => [x, y + up, z, Block.STONE] as const));
    expect(Math.max(Math.abs(one[0] - x), Math.abs(one[2] - z))).toBe(1);
    const wall = near.flatMap(([bx, bz]) =>
      [0, 1].map((up) => [bx, y + up, bz, Block.STONE] as const),
    );
    expect(at(wall)).toEqual([x, y + 2, z]);
    const hole = near.flatMap(([bx, bz]) =>
      [1, 2, 3].map((down) => [bx, y - down, bz, Block.AIR] as const),
    );
    expect(at(hole)).toEqual([x, y - 3, z]);
  });

  const IRON = RECIPES.filter((r) => r.name.startsWith('iron_') && r.name !== 'iron_block');

  it('AC5.4: iron can be made at once when the key was found', () => {
    const recipe = RECIPES.find((r) => r.name === 'iron_ingot');
    const slots = [
      { item: Block.IRON_ORE, count: 1 },
      { item: Item.COAL, count: 1 },
    ];
    const old = changed(OLD.finished, (m) => ({
      player: { ...m.player, slots: m.player.slots.map((_, i) => slots[i] ?? null) },
    }));
    const { session, world, pose, results } = openOld(old, NEXT_HALF);
    const [x, y, z] = cellOf(pose);
    world.setBlock(x + 1, y, z, Block.FURNACE);
    session.submit({ kind: 'craft', recipe: recipe?.id ?? 0 });
    expect(results).toEqual(['ok']);
    expect(countItems(session.record.slots, Item.IRON_INGOT)).toBe(1);
  });

  it('AC5.4: iron stays locked in chapter 4, and opens with the key in the others', () => {
    expect(IRON.length).toBeGreaterThan(1);
    const open = (id: OldWorldId): boolean[] => {
      const { record, progress } = openOld(OLD[id], NEXT_HALF).session;
      return IRON.map((r) => recipeUnlocked(r.id, record, progress, tables));
    };
    expect(new Set(open('chapter4'))).toEqual(new Set([false]));
    for (const id of ['midnight', 'finished', 'room'] as const)
      expect(new Set(open(id)), id).toEqual(new Set([true]));
  });

  it('AC5.4: at most two notices follow the load; the new layers are named together', () => {
    const updated = 'This story was updated';
    const map = 'New on the map: Iron, Chest';
    expect(openOld(OLD.finished, NEXT_HALF).notices).toEqual([updated, map]);
    expect(openOld(OLD.room, NEXT_HALF).notices).toEqual([updated, map]);
    expect(openOld(OLD.midnight, NEXT_HALF).notices).toEqual([updated, map]);
    expect(openOld(OLD.chapter4, NEXT_HALF).notices).toEqual([updated]);
  });

  const KEY = Item.TOR_KEY;
  const without = (record: PlayerRecord): PlayerRecord => ({
    ...record,
    slots: record.slots.map((s) => (s?.item === KEY ? null : s)),
  });

  it('AC5.5: the key stays in the bag', () => {
    const saved = openOld(OLD.finished, NEXT_HALF).save();
    expect(countItems(decoded(saved).meta.player.slots, KEY)).toBe(1);
    expect(countEverywhere(saved, KEY)).toBe(1);
  });

  it('AC5.5: a key put into its chest stays there', () => {
    const [x, y, z] = homeOf(NEXT_HALF, KEY);
    const opened = openOld(
      changed(OLD.finished, () => ({ pose: poseAt([x, y + 1, z]) })),
      STORY_3,
    );
    opened.block(x, y, z);
    const from = opened.session.record.slots.findIndex((s) => s?.item === KEY);
    opened.session.submit({
      ...{ kind: 'chestMove', x, y, z, item: KEY },
      ...{ from, fromChest: false, to: 5, toChest: true },
    });
    expect(opened.results).toEqual(['ok']);
    const old = opened.save();
    // The world of version 1, as `openOld` with today's story leaves it.
    expect(decoded(old).meta.story?.version).toBe(1);
    const saved = openOld(old, NEXT_HALF).save();
    expect(countItems(decoded(saved).meta.player.slots, KEY)).toBe(0);
    expect(countEverywhere(saved, KEY)).toBe(1);
    expect(tableOf(saved, NEXT_HALF).chests).toEqual(tableOf(old, NEXT_HALF).chests);
  });

  it("AC5.5: a key in a guest's record goes back into its chest", () => {
    const old = changed(OLD.room, (m) => ({
      player: without(m.player),
      guests: m.guests.map((g) => ({
        ...g,
        record: {
          ...without(g.record),
          slots: without(g.record).slots.map((s, i) => (i === 35 ? { item: KEY, count: 1 } : s)),
        },
      })),
    }));
    expect(countEverywhere(old, KEY)).toBe(1);
    const opened = openOld(old, NEXT_HALF);
    const [x, y, z] = homeOf(NEXT_HALF, KEY);
    opened.block(x, y, z);
    const chest = opened.world.getState(x, y, z);
    expect(chest?.kind === 'chest' && countItems(chest.slots, KEY)).toBe(1);
    expect(countEverywhere(opened.save(), KEY)).toBe(1);
  });

  it('AC5.6: opened as a room, the guest who was there before finds everything', async () => {
    const before = tableOf(OLD.room, NEXT_HALF);
    const opened = openOld(OLD.room, NEXT_HALF);
    const { meta, edits, states } = decoded(opened.save());
    const [guest] = meta.guests;
    if (!guest) throw new Error('no guest');
    const rig = new Rig({
      ...{ mode: 'gathering', timeouts: false, story: NEXT_HALF, saved: { edits, states } },
      ...{ time: meta.time, guests: meta.guests, progress: meta.progress },
      ...{ hostRecord: meta.player, storyState: { flags: opened.session.flags, last: [] } },
      frozen: true,
    });
    await rig.open();
    const g = rig.guest({ key: guest.key, name: guest.name });
    expect(await rig.join(g, 2000)).toBeNull();
    await rig.run(300);
    expect(g.client.record).toEqual(guest.record);
    expect(cellOf(g.welcome?.pose ?? { x: 0, y: 0, z: 0 })).toEqual(cellOf(guest.pose));
    expect(g.progress.done.length === 0 ? g.welcome?.progress?.done : g.progress.done).toEqual(
      before.done,
    );
    expect(rig.guestHash(g)).toBe(rig.hostHash());
    // What the room would save now.
    const keys = new Set([...rig.world.edits.keys(), ...rig.world.states.keys()]);
    const room = {
      chunks: encodeChunks(meta.id, rig.world.edits, keys, rig.world.states),
      meta: encodeMeta({
        ...meta,
        player: rig.hostRecord,
        guests: rig.host.guestEntries(),
        progress: rig.host.progress,
        flags: [...rig.host.flags].sort(),
        time: rig.host.timeOfDay(),
      }),
    };
    expect(tableOf(room, NEXT_HALF)).toEqual(before);
    expect(countEverywhere(room, KEY)).toBe(1);
  });

  it('a room opened before the first step: its first step finishes the task set long ago', async () => {
    const { meta, edits, states } = decoded(openOld(OLD.finished, NEXT_HALF).save());
    const rig = new Rig({
      ...{ mode: 'gathering', timeouts: false, story: NEXT_HALF, saved: { edits, states } },
      ...{ time: meta.time, progress: meta.progress, hostRecord: meta.player },
      storyState: { flags: new Set([...(meta.flags ?? []), NEXT_READ]), last: [] },
      frozen: true,
    });
    await rig.open();
    expect(rig.host.progress.done).not.toContain(NEXT_TASK);
    rig.host.local.noteUpdated();
    expect(rig.host.progress.done).toContain(NEXT_TASK);
    expect(rig.hostRecord.xp).toBe(meta.player.xp + 10);
  });

  it('AC5.7: a world of version 2 opened again changes nothing', () => {
    for (const id of ['finished', 'room'] as const) {
      const saved = openOld(OLD[id], NEXT_HALF).save();
      const { meta } = decoded(saved);
      expect(carriedOn(meta, NEXT_HALF, { getBlock: () => Block.STONE })).toBe(meta);
      const again = openOld(saved, NEXT_HALF);
      expect(again.save()).toEqual(saved);
      expect([again.page, again.notices, again.outcomes]).toEqual([null, [], []]);
    }
  });
});
