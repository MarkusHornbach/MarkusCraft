// Story 3, second half, B1 and B10 (AC1.3, AC10.1, AC10.3): every world saved by the first half opens in the whole story, and goes on.
import { describe, expect, it } from 'vitest';
import { countItems } from '../../../items/inventory';
import { Item } from '../../../items/items';
import { RECIPES } from '../../../items/recipes';
import { guideAfter } from '../../../progress/guide';
import { openChapter, recipeUnlocked } from '../../../progress/progress';
import { encodeMeta } from '../../../save/saveFormat';
import { BAR_FLAGS } from '../../../testing/endingSite';
import { LOWFIRE_GROUND } from '../../../testing/homeGround';
import type { Cell } from '../../../testing/landSite';
import { Rig } from '../../../testing/netRig';
import { OLD_WORLDS, type OldWorldId, type StoredWorld } from '../../../testing/oldWorlds';
import { decoded, openOld, tableOf } from '../../../testing/openOld';
import {
  DONE,
  OLD,
  WITH_KEY,
  allAt,
  cellOf,
  changed,
  guestsWithBags,
  keptOf,
  poseAt,
} from '../../../testing/savedWorlds';
import { Block, isSolid } from '../../../world/blocks';
import { layoutOf } from '../../baseLayout';
import { checkStory } from '../../check';
import { CHUNK_SIZE } from '../../../game/config';
import { storyTables } from '../../story';
import { CHAPTER, TASK } from '../book';
import { FIRST_HALF } from '../half1';
import { HOME_SLEPT } from '../night';
import { STORY_3 } from '../story3';
import { CHAPTER_2, TASK_2 } from './book';
import { DELVE_FLOOR } from './delve';
import { END_OPEN, END_SEALED } from './voicesEnd';
import { HALF2 } from './values';

const tables = storyTables(STORY_3);
const at = (name: string): Cell =>
  layoutOf(STORY_3).markers.get(name)?.from ?? expect.fail(`no marker ${name}`);

/** Of a world without them: its own chapter goes on. */
const ON_THE_WAY = OLD_WORLDS.filter((id) => !DONE.some((d) => d === id));

describe('the saved worlds of the first half in the whole story', () => {
  it('it passes the check, with its news and who is moved', () => {
    expect(checkStory(STORY_3)).toEqual({ ok: true, errors: [], warnings: [] });
  });

  it.each(OLD_WORLDS)('AC10.1: %s: everything of the table of A5 is kept', (id) => {
    const old = guestsWithBags(OLD[id]);
    const before = tableOf(old, STORY_3);
    for (const g of before.guests) expect(g.slots.filter(Boolean).length).toBeGreaterThan(5);
    const opened = openOld(old, STORY_3);
    const saved = opened.save();
    const after = keptOf(old, saved);
    if (id === 'two') {
      // The guest stood on the stones of the court, which are gone: `resettle` names it.
      const [guest] = after.guests;
      const [x, y, z] = at('court.firm');
      expect(guest.at).toEqual([x + 0.5, y, z + 0.5]);
      expect({ ...after, guests: [{ ...guest, at: before.guests[0].at }] }).toEqual(before);
    } else expect(after).toEqual(before);
    expect(opened.world.verifyLight()).toBe(0);
    // Saved by this build and opened once more: the same world, and nothing is told again.
    const again = openOld(saved, STORY_3);
    expect(again.save()).toEqual(saved);
    expect([again.page, again.notices, again.outcomes]).toEqual([null, [], []]);
  });

  it.each(DONE)('AC10.3: %s: chapter 8 is open, its page comes once, one line on the map', (id) => {
    const opened = openOld(OLD[id], STORY_3);
    expect(openChapter(opened.session.progress, tables)?.id).toBe(CHAPTER_2.iron);
    expect(opened.page).toEqual({ kind: 'chapter', chapter: CHAPTER_2.iron });
    expect(opened.notices).toEqual(['This story was updated', 'New on the map: Iron, Chest']);
    // The first half's ending is not told again.
    expect(opened.outcomes).toEqual([]);
  });

  it.each(ON_THE_WAY)('AC10.3: %s: its own chapter stays open, no page', (id) => {
    const opened = openOld(OLD[id], STORY_3);
    const own = openChapter(decoded(OLD[id]).meta.progress, storyTables(FIRST_HALF));
    expect(own).not.toBeNull();
    expect(openChapter(opened.session.progress, tables)?.id).toBe(own?.id);
    expect(opened.page).toBeNull();
    const line = WITH_KEY.some((k) => k === id) ? ['New on the map: Iron, Chest'] : [];
    expect(opened.notices).toEqual(['This story was updated', ...line]);
  });

  /** The night of the first half is over: what the book says then. */
  function morningOf(opened: ReturnType<typeof openOld>): void {
    const { progress } = opened.session;
    expect(progress.done).toContain(TASK.night);
    expect(openChapter(progress, tables)?.id).toBe(CHAPTER_2.iron);
    expect(guideAfter(opened.outcomes, progress, tables)).toEqual({
      kind: 'chapter',
      chapter: CHAPTER_2.iron,
    });
    const again = openOld(opened.save(), STORY_3);
    expect([again.page, again.outcomes, again.notices]).toEqual([null, [], []]);
  }

  it('AC10.3: saved at midnight: the log, the sleep, and in the morning chapter 8 opens', () => {
    // A log was fetched, and is in the hand.
    const slot = 0;
    const log = { item: Block.LOG, count: 1 };
    const opened = openOld(
      changed(OLD.midnight, ({ player }) => ({
        player: { ...player, slots: player.slots.map((s, i) => (i === slot ? log : s)) },
      })),
      STORY_3,
    );
    const { session } = opened;
    const [x, y, z] = LOWFIRE_GROUND.log;
    session.submit({ kind: 'place', x, y, z, slot });
    const [bx, by, bz] = LOWFIRE_GROUND.bowl;
    session.submit({ kind: 'rest', x: bx, y: by, z: bz });
    expect(opened.results).toEqual(['ok', 'ok']);
    morningOf(opened);
  });

  it.each(['chapter4', 'at-4'] as const)(
    'AC10.3: %s: after its first morning chapter 8 opens, with its page',
    (id) => {
      const stored = openOld(OLD[id], STORY_3).save();
      // Chapters 4 to 7 as the same player played them, saved by this build.
      const { flags, progress, player } = decoded(OLD['at-7']).meta;
      const opened = openOld(
        changed(stored, () => ({ flags, progress, player })),
        STORY_3,
      );
      expect([opened.page, opened.outcomes]).toEqual([null, []]);
      expect(openChapter(opened.session.progress, tables)?.id).toBe(CHAPTER.feet);
      opened.session.changeFlags([HOME_SLEPT], []);
      morningOf(opened);
    },
  );

  const IRON = RECIPES.filter((r) => r.name.startsWith('iron_') && r.name !== 'iron_block');

  it('iron can be made where the key was found, and not before', () => {
    const open = (id: OldWorldId): boolean[] => {
      const { record, progress } = openOld(OLD[id], STORY_3).session;
      return IRON.map((r) => recipeUnlocked(r.id, record, progress, tables));
    };
    for (const id of OLD_WORLDS)
      expect(new Set(open(id)), id).toEqual(new Set([WITH_KEY.some((k) => k === id)]));
  });

  it('the sword finishes chapter 8, and the first half’s ending is not told', () => {
    const slots = [
      { item: Item.IRON_INGOT, count: 2 },
      { item: Item.HEARTWOOD, count: 2 },
    ];
    const { meta } = decoded(OLD.finished);
    const player = { ...meta.player, slots: meta.player.slots.map((_, i) => slots[i] ?? null) };
    const stored = { ...OLD.finished, meta: encodeMeta({ ...meta, player }) };
    const { session, world, pose, results } = openOld(stored, STORY_3);
    const [x, y, z] = cellOf(pose);
    world.setBlock(x + 1, y, z, Block.WORKBENCH);
    const recipe = RECIPES.find((r) => r.name === 'iron_sword');
    session.submit({ kind: 'craft', recipe: recipe?.id ?? 0 });
    expect(results).toEqual(['ok']);
    expect(countItems(session.record.slots, Item.IRON_SWORD)).toBe(1);
    expect(session.progress.done).toContain(TASK_2.sword);
    expect(openChapter(session.progress, tables)?.id).toBe(CHAPTER_2.before);
    expect(tables.ending).not.toEqual(storyTables(FIRST_HALF).ending);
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
      STORY_3,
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
      expect(roadOf(openOld(OLD[id], STORY_3))).toEqual(['closed', OLD_BOWLS]);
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
      const again = openOld(opened.save(), STORY_3);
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
        const opened = openOld(SAVED, STORY_3);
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
          const again = openOld(stored, STORY_3);
          again.step();
          expect([again.page, again.outcomes, again.notices]).toEqual([null, [], []]);
          expect(ends(again.session.flags)).toEqual([ENDS[side]]);
          expect([...PLACES, BEHIND, POST].map((c) => again.block(...c))).toEqual(VALLEYS[side]);
          expect(again.world.verifyLight()).toBe(0);
          stored = again.save();
        }

        const { meta, edits, states } = decoded(stored);
        const rig = new Rig({
          ...{ story: STORY_3, mode: 'gathering', timeouts: false, saved: { edits, states } },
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
    const opened = openOld(allAt(OLD.room, cell), STORY_3);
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
    expect(openOld(down, STORY_3).now().pose).toEqual(decoded(down).meta.pose);
  });

  it('who was saved beside them is not moved', () => {
    const beside: Cell[] = [[mx + 4, 54, mz], [146, 52, -15], at('delve.firm'), at('court.firm')];
    for (const cell of beside)
      expect(openOld(allAt(OLD.finished, cell), STORY_3).now().pose).toEqual(poseAt(cell));
  });
});
