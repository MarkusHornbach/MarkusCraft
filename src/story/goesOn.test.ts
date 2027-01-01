// Story 3 A5: how a world goes on in a build whose story has more, with worlds of `story-3`'s first half. What each saved world keeps: `story3/half2/savedWorlds.test.ts`.
import { describe, expect, it } from 'vitest';
import type { PlayerRecord } from '../actions/playerRecord';
import { countItems } from '../items/inventory';
import { Item } from '../items/items';
import { RECIPES } from '../items/recipes';
import { encodeChunks, encodeMeta } from '../save/saveFormat';
import { type Cell, landMarker } from '../testing/landSite';
import { OLD_WORLDS } from '../testing/oldWorlds';
import { countEverywhere, decoded, homeOf, openOld, tableOf } from '../testing/openOld';
import { Rig } from '../testing/netRig';
import { OLD, cellOf, changed, guestsWithBags, poseAt } from '../testing/savedWorlds';
import { Block, isSolid } from '../world/blocks';
import { carriedOn } from './goesOn';
import { FIRST_HALF } from './story3/half1';
import { TASK_2 } from './story3/half2/book';
import { HOME_STAGE_4 } from './story3/half2/voicesRoad';
import { STORY_3 } from './story3/story3';

const at = (name: string): Cell => landMarker(name).from;
const FIRM = at('court.firm');
const SHAFT = at('shaft.foot');
/** After the sword the open task is that of the stores, and its flag may have been set before. */
const [SWORD_DONE, STORES_XP] = [TASK_2.sword, 5];

describe('a world goes on (A5)', () => {
  it('a new task whose flag was set long ago is done at the first step', () => {
    const early = changed(OLD.finished, (m) => ({
      flags: [...(m.flags ?? []), HOME_STAGE_4].sort(),
      progress: { ...m.progress, done: [...m.progress.done, SWORD_DONE] },
    }));
    const opened = openOld(early, STORY_3);
    expect(opened.session.progress.done).toContain(TASK_2.stores);
    expect(opened.outcomes.length).toBeGreaterThan(0);
  });

  it('AC5.3: a player one block beside it is not moved', () => {
    for (const cell of [[SHAFT[0] + 4, 54, SHAFT[2]], FIRM] as const) {
      const old = changed(OLD.finished, () => ({ pose: poseAt(cell) }));
      expect(openOld(old, STORY_3).now().pose).toEqual(poseAt(cell));
    }
  });

  it('AC5.3: at the edge, held up by the stones alone: moved too', () => {
    const [x, y, z] = [261.75, 57, -30.5];
    const old = changed(OLD.finished, () => ({ pose: { x, y, z, yaw: 0, pitch: 0 } }));
    expect(cellOf(openOld(old, STORY_3).now().pose)).toEqual(FIRM);
  });

  it('AC5.3: where the players built or dug at the marker, one stands beside it, or in its column', () => {
    const [x, y, z] = FIRM;
    const near = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dz) => [x + dx, z + dz] as const));
    const at = (edits: readonly (readonly [number, number, number, number])[]) => {
      const opened = openOld(OLD.finished, STORY_3);
      opened.block(x, y, z);
      for (const [bx, by, bz, id] of edits) opened.world.setBlock(bx, by, bz, id);
      const getBlock = opened.block;
      const meta = { ...opened.now(), pose: poseAt([272, 58, -31]) };
      const old = { ...meta, story: { id: 'story-3', version: 1, base: STORY_3.base } };
      const cell = cellOf(carriedOn(old, STORY_3, { getBlock }).pose);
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

  it('AC5.4: iron can be made at once when the key was found', () => {
    const recipe = RECIPES.find((r) => r.name === 'iron_ingot');
    const slots = [
      { item: Block.IRON_ORE, count: 1 },
      { item: Item.COAL, count: 1 },
    ];
    const old = changed(OLD.finished, (m) => ({
      player: { ...m.player, slots: m.player.slots.map((_, i) => slots[i] ?? null) },
    }));
    const { session, world, pose, results } = openOld(old, STORY_3);
    const [x, y, z] = cellOf(pose);
    world.setBlock(x + 1, y, z, Block.FURNACE);
    session.submit({ kind: 'craft', recipe: recipe?.id ?? 0 });
    expect(results).toEqual(['ok']);
    expect(countItems(session.record.slots, Item.IRON_INGOT)).toBe(1);
  });

  const KEY = Item.TOR_KEY;
  const without = (record: PlayerRecord): PlayerRecord => ({
    ...record,
    slots: record.slots.map((s) => (s?.item === KEY ? null : s)),
  });

  it('AC5.5: the key stays in the bag', () => {
    const saved = openOld(OLD.finished, STORY_3).save();
    expect(countItems(decoded(saved).meta.player.slots, KEY)).toBe(1);
    expect(countEverywhere(saved, KEY)).toBe(1);
  });

  it('AC5.5: a key put into its chest stays there', () => {
    const [x, y, z] = homeOf(STORY_3, KEY);
    const opened = openOld(
      changed(OLD.finished, () => ({ pose: poseAt([x, y + 1, z]) })),
      FIRST_HALF,
    );
    opened.block(x, y, z);
    const from = opened.session.record.slots.findIndex((s) => s?.item === KEY);
    opened.session.submit({
      ...{ kind: 'chestMove', x, y, z, item: KEY },
      ...{ from, fromChest: false, to: 5, toChest: true },
    });
    expect(opened.results).toEqual(['ok']);
    const old = opened.save();
    // The world of version 1, as `openOld` with the first half leaves it.
    expect(decoded(old).meta.story?.version).toBe(1);
    const saved = openOld(old, STORY_3).save();
    expect(countItems(decoded(saved).meta.player.slots, KEY)).toBe(0);
    expect(countEverywhere(saved, KEY)).toBe(1);
    expect(tableOf(saved, STORY_3).chests).toEqual(tableOf(old, STORY_3).chests);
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
    const opened = openOld(old, STORY_3);
    const [x, y, z] = homeOf(STORY_3, KEY);
    opened.block(x, y, z);
    const chest = opened.world.getState(x, y, z);
    expect(chest?.kind === 'chest' && countItems(chest.slots, KEY)).toBe(1);
    expect(countEverywhere(opened.save(), KEY)).toBe(1);
  });

  it.each(OLD_WORLDS)(
    'AC5.6, AC10.1: %s: opened as a room, a guest who was there before finds everything',
    async (id) => {
      const stored = openOld(guestsWithBags(OLD[id]), STORY_3).save();
      const { meta, edits, states } = decoded(stored);
      const [guest] = meta.guests;
      const rig = new Rig({
        ...{ mode: 'gathering', timeouts: false, story: STORY_3, saved: { edits, states } },
        ...{ time: meta.time, guests: meta.guests, progress: meta.progress },
        ...{ hostRecord: meta.player, storyState: { flags: new Set(meta.flags), last: [] } },
        frozen: true,
      });
      await rig.open();
      const g = rig.guest(guest ? { key: guest.key, name: guest.name } : {});
      expect(await rig.join(g, 2000)).toBeNull();
      await rig.run(300);
      if (guest) {
        expect(g.client.record).toEqual(guest.record);
        expect(cellOf(g.welcome?.pose ?? { x: 0, y: 0, z: 0 })).toEqual(cellOf(guest.pose));
      }
      expect(g.welcome?.progress?.done).toEqual(meta.progress.done);
      expect(rig.guestHash(g)).toBe(rig.hostHash());
      // What the room would save now.
      const keys = new Set([...rig.world.edits.keys(), ...rig.world.states.keys()]);
      const known = new Set(meta.guests.map((other) => other.key));
      const room = {
        chunks: encodeChunks(meta.id, rig.world.edits, keys, rig.world.states),
        meta: encodeMeta({
          ...meta,
          player: rig.hostRecord,
          guests: rig.host.guestEntries().filter((entry) => known.has(entry.key)),
          progress: rig.host.progress,
          flags: [...rig.host.flags].sort(),
          time: rig.host.timeOfDay(),
        }),
      };
      expect(tableOf(room, STORY_3)).toEqual(tableOf(stored, STORY_3));
      expect(countEverywhere(room, KEY)).toBe(countEverywhere(OLD[id], KEY));
    },
  );

  it('a room opened before the first step: its first step finishes the task set long ago', async () => {
    // `once.road-opens`: no other flag changes at the first step.
    const { meta, edits, states } = decoded(openOld(OLD.finished, STORY_3).save());
    const rig = new Rig({
      ...{ mode: 'gathering', timeouts: false, story: STORY_3, saved: { edits, states } },
      ...{
        time: meta.time,
        progress: { ...meta.progress, done: [...meta.progress.done, SWORD_DONE] },
        hostRecord: meta.player,
      },
      storyState: {
        flags: new Set([...(meta.flags ?? []), HOME_STAGE_4, 'once.road-opens']),
        last: [],
      },
      frozen: true,
    });
    await rig.open();
    expect(rig.host.progress.done).not.toContain(TASK_2.stores);
    rig.host.local.noteUpdated();
    expect(rig.host.progress.done).toContain(TASK_2.stores);
    expect(rig.hostRecord.xp).toBe(meta.player.xp + STORES_XP);
  });

  it('AC5.7: a world of version 2 is carried on as it is', () => {
    const { meta } = decoded(openOld(OLD.finished, STORY_3).save());
    expect(carriedOn(meta, STORY_3, { getBlock: () => Block.STONE })).toBe(meta);
  });
});
