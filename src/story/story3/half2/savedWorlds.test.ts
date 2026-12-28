// Story 3, second half, B1 (AC1.3): the four worlds saved by the first half open in the full story as the next version of it.
import { beforeAll, describe, expect, it } from 'vitest';
import { countItems } from '../../../items/inventory';
import { Item } from '../../../items/items';
import { RECIPES } from '../../../items/recipes';
import { guideAfter } from '../../../progress/guide';
import { openChapter, recipeUnlocked } from '../../../progress/progress';
import { encodeMeta } from '../../../save/saveFormat';
import { FULL_AS_NEXT } from '../../../testing/fullAsNext';
import { BAR_FLAGS } from '../../../testing/endingSite';
import type { Cell } from '../../../testing/landSite';
import { Rig } from '../../../testing/netRig';
import type { OldWorldId, StoredWorld } from '../../../testing/oldWorlds';
import { decoded, openOld, tableOf } from '../../../testing/openOld';
import chapter4 from '../../../testing/saved/chapter4.json';
import finished from '../../../testing/saved/finished.json';
import midnight from '../../../testing/saved/midnight.json';
import room from '../../../testing/saved/room.json';
import { Block, isSolid } from '../../../world/blocks';
import { layoutOf } from '../../baseLayout';
import { checkStory } from '../../check';
import { CHUNK_SIZE } from '../../../game/config';
import { blockIndex } from '../../../world/chunk';
import { rehearse, storyTables } from '../../story';
import { STORY_3 } from '../story3';
import { CHAPTER_2, TASK_2 } from './book';
import { DELVE_FLOOR } from './delve';
import { END_OPEN, END_SEALED } from './voicesEnd';
import { HALF2 } from './values';

const OLD = { finished, chapter4, midnight, room } as unknown as Record<OldWorldId, StoredWorld>;
const tables = storyTables(FULL_AS_NEXT);
const at = (name: string): Cell =>
  layoutOf(FULL_AS_NEXT).markers.get(name)?.from ?? expect.fail(`no marker ${name}`);

/** As `tableOf` writes a block. */
function written([wx, y, wz]: Cell, block: number): string {
  const chunk = [Math.floor(wx / CHUNK_SIZE), Math.floor(wz / CHUNK_SIZE)] as const;
  const [x, z] = [wx - chunk[0] * CHUNK_SIZE, wz - chunk[1] * CHUNK_SIZE];
  return `${String(chunk)}:${blockIndex(x, y, z)}=${block}`;
}
/** The grille over the Tor Gate's keyhole, and no slate on the crown yet (B6a). */
const NEW_BLOCKS = [
  written(at('court.lock'), Block.IRON_BLOCK),
  written(at('tor-crown.slate'), Block.AIR),
];

// Every world of this file is one of the build that brings the second half.
beforeAll(() => rehearse(FULL_AS_NEXT));

const poseAt = ([x, y, z]: Cell) => ({ x: x + 0.5, y, z: z + 0.5, yaw: 0.5, pitch: 0 });
const cellOf = (p: { x: number; y: number; z: number }): Cell => [
  Math.floor(p.x),
  Math.floor(p.y),
  Math.floor(p.z),
];

/** Everybody of a stored world saved at one cell, bound to a fire there. */
function allAt(stored: StoredWorld, cell: Cell): StoredWorld {
  const { meta } = decoded(stored);
  const moved = {
    ...meta,
    pose: poseAt(cell),
    player: { ...meta.player, respawn: cell },
    guests: meta.guests.map((g) => ({
      ...g,
      pose: poseAt(cell),
      record: { ...g.record, respawn: cell },
    })),
  };
  return { ...stored, meta: encodeMeta(moved) };
}

describe('the four saved worlds in the full story (AC1.3)', () => {
  it('it passes the check as the next version, with its news and who is moved', () => {
    expect(checkStory(FULL_AS_NEXT)).toEqual({ ok: true, errors: [], warnings: [] });
  });

  it.each(['finished', 'chapter4', 'midnight', 'room'] as const)(
    '%s: everything of the table of A5 is kept',
    (id) => {
      const before = tableOf(OLD[id], FULL_AS_NEXT);
      const opened = openOld(OLD[id], FULL_AS_NEXT);
      const after = tableOf(opened.save(), FULL_AS_NEXT);
      const flags = after.flags?.filter((f) => before.flags?.includes(f) || !f.startsWith('seen.'));
      // New is only what the full story sets over its own blocks.
      const blocks = after.blocks.filter((b) => !NEW_BLOCKS.includes(b));
      expect({ ...after, flags, blocks }).toEqual(before);
      expect(opened.world.verifyLight()).toBe(0);
    },
  );

  it.each(['finished', 'room'] as const)('%s: chapter 8 is open and its page comes once', (id) => {
    const opened = openOld(OLD[id], FULL_AS_NEXT);
    expect(openChapter(opened.session.progress, tables)?.id).toBe(CHAPTER_2.iron);
    expect(opened.page).toEqual({ kind: 'chapter', chapter: CHAPTER_2.iron });
    expect(opened.notices).toEqual(['This story was updated', 'New on the map: Iron, Chest']);
    const again = openOld(opened.save(), FULL_AS_NEXT);
    expect([again.page, again.notices]).toEqual([null, []]);
  });

  it.each(['chapter4', 'midnight'] as const)('%s: its own chapter stays open', (id) => {
    const opened = openOld(OLD[id], FULL_AS_NEXT);
    const own = openChapter(decoded(OLD[id]).meta.progress, storyTables(STORY_3));
    expect(openChapter(opened.session.progress, tables)?.id).toBe(own?.id);
    expect(opened.page).toBeNull();
  });

  const IRON = RECIPES.filter((r) => r.name.startsWith('iron_') && r.name !== 'iron_block');

  it('iron can be made where the key was found, and not before', () => {
    const open = (id: OldWorldId): boolean[] => {
      const { record, progress } = openOld(OLD[id], FULL_AS_NEXT).session;
      return IRON.map((r) => recipeUnlocked(r.id, record, progress, tables));
    };
    expect(new Set(open('chapter4'))).toEqual(new Set([false]));
    for (const id of ['midnight', 'finished', 'room'] as const)
      expect(new Set(open(id)), id).toEqual(new Set([true]));
  });

  it('the sword finishes chapter 8, and the first half’s ending is not told', () => {
    const slots = [
      { item: Item.IRON_INGOT, count: 2 },
      { item: Item.HEARTWOOD, count: 2 },
    ];
    const { meta } = decoded(OLD.finished);
    const player = { ...meta.player, slots: meta.player.slots.map((_, i) => slots[i] ?? null) };
    const stored = { ...OLD.finished, meta: encodeMeta({ ...meta, player }) };
    const { session, world, pose, results } = openOld(stored, FULL_AS_NEXT);
    const [x, y, z] = cellOf(pose);
    world.setBlock(x + 1, y, z, Block.WORKBENCH);
    const recipe = RECIPES.find((r) => r.name === 'iron_sword');
    session.submit({ kind: 'craft', recipe: recipe?.id ?? 0 });
    expect(results).toEqual(['ok']);
    expect(countItems(session.record.slots, Item.IRON_SWORD)).toBe(1);
    expect(session.progress.done).toContain(TASK_2.sword);
    expect(openChapter(session.progress, tables)?.id).toBe(CHAPTER_2.before);
    expect(tables.ending).not.toEqual(storyTables(STORY_3).ending);
  });

  /** The first half's end, then the sword forged and six pieces of food put into a chest at home. */
  function supplied(id: 'finished' | 'room') {
    const slots = [
      { item: Item.IRON_INGOT, count: 2 },
      { item: Item.HEARTWOOD, count: 2 },
      { item: Block.CHEST, count: 1 },
      { item: Item.COOKED_MEAT, count: HALF2.stores },
    ];
    const { meta } = decoded(OLD[id]);
    const player = { ...meta.player, slots: meta.player.slots.map((_, i) => slots[i] ?? null) };
    // Beside the bowl, by day.
    const [x, y, z] = at('shore.start');
    const pose = poseAt([x, y, z]);
    const opened = openOld(
      { ...OLD[id], meta: encodeMeta({ ...meta, player, pose, time: 0.1 }) },
      FULL_AS_NEXT,
    );
    const { world, session } = opened;
    world.setBlock(x + 1, y, z, Block.WORKBENCH);
    const recipe = RECIPES.find((r) => r.name === 'iron_sword')?.id ?? 0;
    session.submit({ kind: 'craft', recipe });
    session.submit({ kind: 'place', x: x - 1, y, z, slot: 2 });
    const item = Item.COOKED_MEAT;
    session.submit({ kind: 'quickMove', x: x - 1, y, z, slot: 3, fromChest: false, item });
    opened.step();
    expect(opened.results).toEqual(['ok', 'ok', 'ok']);
    return opened;
  }
  /** The wheel tower's bowl is new, and the one behind the Tor Gate. */
  const NEW_BOWLS: readonly string[] = ['delve', 'tor'];
  const OLD_BOWLS = HALF2.road.stops.filter((id) => !NEW_BOWLS.includes(id));
  const roadOf = (opened: ReturnType<typeof openOld>) => {
    const road = opened.session.fireRoad();
    return [road?.state, road?.stops.map((s) => s.id)];
  };

  it.each(['finished', 'room'] as const)(
    '%s: no `road.` flag, and it knows Lowfire and the Waygate; the wheel tower after its use (AC3.3)',
    (id) => {
      expect(decoded(OLD[id]).meta.flags?.filter((f) => f.startsWith('road.'))).toEqual([]);
      expect(roadOf(openOld(OLD[id], FULL_AS_NEXT))).toEqual(['closed', OLD_BOWLS]);
      const opened = supplied(id);
      expect(roadOf(opened)).toEqual(['open', OLD_BOWLS]);
      const [x, y, z] = at('delve-bowl.fire');
      opened.block(x, y, z);
      Object.assign(opened.pose, { x: x + 1.5, y, z: z + 0.5 });
      opened.step();
      expect(roadOf(opened)).toEqual(['open', OLD_BOWLS]);
      opened.session.submit({ kind: 'rest', x, y, z, bind: true });
      expect(opened.results.at(-1)).toBe('ok');
      expect(roadOf(opened)).toEqual(['open', HALF2.road.stops.filter((s) => s !== 'tor')]);
    },
  );

  it.each(['finished', 'room'] as const)(
    '%s: after the stores one may stop: saved and loaded, the same place, chapter 10 open, its page once (AC3.5)',
    (id) => {
      const opened = supplied(id);
      expect(openChapter(opened.session.progress, tables)?.id).toBe(CHAPTER_2.under);
      const pages = opened.outcomes.filter((o) => o.kind === 'chapterDone');
      expect(pages.map((o) => o.chapter)).toEqual([CHAPTER_2.iron, CHAPTER_2.before]);
      const again = openOld(opened.save(), FULL_AS_NEXT);
      again.step();
      expect(again.now().pose).toEqual(opened.now().pose);
      expect(openChapter(again.session.progress, tables)?.id).toBe(CHAPTER_2.under);
      expect([again.page, again.outcomes, again.notices]).toEqual([null, [], []]);
      expect(roadOf(again)).toEqual(roadOf(opened));
      expect(again.world.verifyLight()).toBe(0);
    },
  );

  describe('the last choice, from one saved world (AC6a.3, AC6b.5)', () => {
    const LEVERS = { right: 'bar-room.right-lever', left: 'bar-room.left-lever' } as const;
    const ENDS = { right: END_OPEN, left: END_SEALED } as const;
    /** One of the lamp posts between the Tor and the Works. */
    const POST: Cell = [213, 57, 27];
    const [wx, wy, wz] = at('bar-room.window');
    /** In the chamber, right behind the window. */
    const BEHIND: Cell = [wx + 1, wy, wz];
    const PLACES: readonly Cell[] = [
      ...Object.values(LEVERS),
      ...['bar-room.bars', 'bar-room.last-door', 'bar-room.crown-door'],
      ...['crown-stair.door', 'tor-crown.cairn-top', 'tor-crown.slate'],
    ].map(at);
    const VALLEYS = {
      right: [
        ...[Block.LEVER_UP, Block.WARDSTONE, Block.AIR, Block.AIR, Block.AIR],
        ...[Block.AIR, Block.STONE_BRICKS, Block.SLATE, Block.AIR, Block.KEEPERS_LAMP],
      ],
      left: [
        ...[Block.WARDSTONE, Block.LEVER_UP, Block.IRON_BLOCK, Block.WARDSTONE, Block.AIR],
        ...[Block.AIR, Block.AIR, Block.AIR, Block.STONE, Block.KEEPERS_LAMP_LIT],
      ],
    } as const;

    /** The host stands between the levers, everything of the book done but the last task. */
    function inBarRoom(): StoredWorld {
      const { meta } = decoded(OLD.finished);
      const [x, y, z] = at(LEVERS.right);
      return {
        ...OLD.finished,
        meta: encodeMeta({
          ...meta,
          flags: [...new Set([...(meta.flags ?? []), ...BAR_FLAGS])].sort(),
          progress: {
            ...meta.progress,
            done: tables.tasks.map((t) => t.id).filter((id) => id !== TASK_2.decide),
          },
          pose: poseAt([x - 2, y - 1, z]),
        }),
      };
    }
    const SAVED = inBarRoom();

    it.each(['right', 'left'] as const)(
      'the %s lever: after two reloads the same valley, the ending told once, also for a guest who comes later',
      async (side) => {
        const opened = openOld(SAVED, FULL_AS_NEXT);
        const [x, y, z] = at(LEVERS[side]);
        opened.block(x, y, z);
        opened.session.submit({ kind: 'pull', x, y, z });
        opened.step();
        expect(opened.results).toEqual(['ok']);
        expect(opened.session.progress.done).toContain(TASK_2.decide);
        expect(guideAfter(opened.outcomes, opened.session.progress, tables)).toEqual({
          kind: 'ending',
        });
        const ends = (flags: ReadonlySet<string>) =>
          Object.values(ENDS).filter((flag) => flags.has(flag));
        let stored = opened.save();
        for (let load = 0; load < 2; load++) {
          const again = openOld(stored, FULL_AS_NEXT);
          again.step();
          expect([again.page, again.outcomes, again.notices]).toEqual([null, [], []]);
          expect(ends(again.session.flags)).toEqual([ENDS[side]]);
          expect([...PLACES, BEHIND, POST].map((c) => again.block(...c))).toEqual(VALLEYS[side]);
          expect(again.world.verifyLight()).toBe(0);
          stored = again.save();
        }

        const { meta, edits, states } = decoded(stored);
        const rig = new Rig({
          ...{ story: FULL_AS_NEXT, mode: 'gathering', timeouts: false, saved: { edits, states } },
          ...{
            hostChunks: 2,
            hostCenter: [Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE)],
          },
          ...{ hostRecord: meta.player, progress: meta.progress },
          storyState: { flags: new Set(meta.flags), last: [] },
        });
        rig.hostPose = meta.pose;
        await rig.open();
        const late = rig.guest();
        expect(await rig.join(late, 2000)).toBeNull();
        await rig.run(500);
        expect(ends(late.client.flags)).toEqual([ENDS[side]]);
        expect(late.outcomes).toEqual([]);
        const world = late.world ?? expect.fail('no world');
        const seen = [...PLACES, BEHIND, POST].map(([bx, by, bz]) => {
          const [cx, cz] = [Math.floor(bx / CHUNK_SIZE), Math.floor(bz / CHUNK_SIZE)];
          if (!world.getChunk(cx, cz)) world.generate(cx, cz);
          return world.getBlock(bx, by, bz);
        });
        expect(seen).toEqual(VALLEYS[side]);
      },
    );
  });

  const [mx, , mz] = at('shaft.foot');
  const GONE: readonly (readonly [string, Cell, string])[] = [
    ['on the stones over the shaft', [mx, 56, mz], 'delve.firm'],
    ['at the edge of the shaft', [mx - 2, 55, mz + 2], 'delve.firm'],
    ['on a pillar over the shaft', [mx + 1, 63, mz], 'delve.firm'],
    ['on the stones of the court', [272, 58, -31], 'court.firm'],
    ['where the stone by the fire bowl stands now', at('delve-bowl.words-all'), 'delve.firm'],
    ['where the fire bowl burns now', at('delve-bowl.fire'), 'delve.firm'],
    ['in the way into the court', [262, 57, -31], 'court.firm'],
    ['where the stone at the last lamp post stands now', at('court-stone.all'), 'court-stone.firm'],
    ['in the camp on the Tor', at('tor-top.words'), 'tor-top.firm'],
    ['where the stair comes out of the Tor now', at('crown-stair.landing'), 'tor-top.firm'],
    ['on the peak over the stair', [325, 98, -45], 'tor-top.firm'],
    ['where the cairn will stand', at('tor-crown.cairn-top'), 'tor-top.firm'],
  ];
  it.each(GONE)('saved %s: everybody stands on firm ground, unhurt', (_name, cell, firm) => {
    const opened = openOld(allAt(OLD.room, cell), FULL_AS_NEXT);
    const { meta } = decoded(opened.save());
    const people = [{ pose: meta.pose, record: meta.player }, ...meta.guests];
    expect(people.length).toBeGreaterThan(1);
    for (const p of people) {
      const [x, y, z] = cellOf(p.pose);
      expect([x, y, z]).toEqual(at(firm));
      expect(isSolid(opened.block(x, y - 1, z))).toBe(true);
      expect([opened.block(x, y, z), opened.block(x, y + 1, z)]).toEqual([Block.AIR, Block.AIR]);
      expect(p.record.respawn).toBeNull();
    }
    expect(meta.player.health).toBe(decoded(OLD.room).meta.player.health);
    // Once: whoever climbs down later is not moved by the next load.
    const down = allAt(opened.save(), [mx, DELVE_FLOOR + 1, mz]);
    expect(openOld(down, FULL_AS_NEXT).now().pose).toEqual(decoded(down).meta.pose);
  });

  it('who was saved beside them is not moved', () => {
    const beside: Cell[] = [[mx + 4, 54, mz], [146, 52, -15], at('delve.firm'), at('court.firm')];
    for (const cell of beside)
      expect(openOld(allAt(OLD.finished, cell), FULL_AS_NEXT).now().pose).toEqual(poseAt(cell));
  });
});
