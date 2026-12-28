// Story 3, second half, B3 (AC3.1, AC3.5): the stores in one chest at home open the fire road; when, where, with another number; the newest words; the night after.
import { SCENARIOS } from '../../../scenarios/registry';
import { describe, expect, it } from 'vitest';
import { STORY3_FOOD_MAX } from '../../../game/config';
import { Item } from '../../../items/items';
import { openChapter, recipeUnlocked } from '../../../progress/progress';
import { RECIPES } from '../../../items/recipes';
import { EVENING_FLAGS, LOWFIRE_GROUND, lowfireSite } from '../../../testing/homeGround';
import { restAllowed, torchCell } from '../../../testing/homeRun';
import { type Cell, landMarker, landWorld, shoreRig } from '../../../testing/landSite';
import { mapContext } from '../../../testing/mapContext';
import { Block } from '../../../world/blocks';
import { evalCondition } from '../../conditions';
import { campBeatenFlag } from '../../flags';
import { type Story, storyTables } from '../../story';
import { HALF1_BOOK } from '../book';
import { BOWL_FED, HALF1_REMINDERS } from '../voicesHalf1';
import { CHAPTER_2, TASK_2 } from './book';
import { GATE_OPEN } from './voicesTor';
import { STORY_3_FULL, fullStory } from './full';
import { HALF2 } from './values';
import { END_SEALED, END_EVENTS } from './voicesEnd';
import { HOME_STAGE_4, IRON_SEEN, ROAD_OPENS } from './voicesRoad';

const [BX, BY, BZ] = landMarker('shore.fire').from;
const HALF1_DONE = HALF1_BOOK.tasks.map((t) => t.id);
const FORGED = { done: [...HALF1_DONE, TASK_2.sword], counts: [] };
const FLAGS = [...EVENING_FLAGS, 'home.haunted', 'home.slept', 'fire.near-said'];
const DAY = 0.2;

const chest = { item: Block.CHEST, count: 2 };
const raw = (count: number) => ({ item: Item.RAW_MEAT, count });
const cooked = (count: number) => ({ item: Item.COOKED_MEAT, count });

function rigOf(o: Parameters<typeof shoreRig>[0] = {}) {
  const story = o.story ?? STORY_3_FULL;
  const world = o.world ?? landWorld(undefined, STORY_3_FULL);
  const rig = shoreRig({ progress: FORGED, flags: FLAGS, ...o, story, world });
  const [x, y, z] = [rig.pose.x - 0.5, rig.pose.y, rig.pose.z - 0.5];
  const chests: Cell[] = [
    [x + 1, y, z],
    [x - 1, y, z],
  ];
  return {
    ...rig,
    chests,
    /** Moves so many pieces of a slot into a chest, and lets one step pass. */
    put([cx, cy, cz]: Cell, slot: number, count: number): void {
      const item = rig.session.record.slots[slot]?.item ?? 0;
      const free = (world.getState(cx, cy, cz)?.slots ?? []).findIndex((s) => s === null);
      const at = { x: cx, y: cy, z: cz, from: slot, fromChest: false, to: free, toChest: true };
      expect(rig.submit({ kind: 'chestMoveSome', ...at, item, count })).toBe('ok');
      rig.at(DAY);
    },
    road: () => rig.session.fireRoad(),
    open: () => openChapter(rig.session.progress, storyTables(story))?.id,
  };
}

describe('the stores open the road (AC3.1)', () => {
  it('the sixth piece in one chest, in the same step; chapter 10 opens with it', () => {
    const rig = rigOf({ items: [chest, raw(3), cooked(3)] });
    expect(rig.open()).toBe(CHAPTER_2.before);
    const [box] = rig.chests;
    expect(rig.place(box)).toBe('ok');
    rig.put(box, 1, 3);
    rig.put(box, 2, HALF2.stores - 4);
    expect(rig.road()?.state).toBe('closed');
    expect([rig.has(HOME_STAGE_4), rig.said]).toEqual([false, []]);
    rig.put(box, 2, 1);
    expect(rig.road()?.state).toBe('open');
    expect(rig.road()?.stops.map((s) => s.id)).toEqual(['shore', 'gate']);
    expect(rig.said).toEqual([ROAD_OPENS.en]);
    expect(rig.session.progress.done).toContain(TASK_2.stores);
    expect(rig.open()).toBe(CHAPTER_2.under);
    // For good, whatever is eaten later, and said once.
    const [x, y, z] = box;
    const item = Item.RAW_MEAT;
    expect(rig.submit({ kind: 'quickMove', x, y, z, slot: 0, fromChest: true, item })).toBe('ok');
    rig.at(0.3);
    expect([rig.road()?.state, rig.said.length]).toEqual(['open', 1]);
  });

  it('three and three in two chests do not', () => {
    const rig = rigOf({ items: [chest, raw(3), cooked(3)] });
    rig.chests.forEach((box, i) => {
      expect(rig.place(box)).toBe('ok');
      rig.put(box, i + 1, 3);
    });
    expect([rig.has(HOME_STAGE_4), rig.road()?.state]).toEqual([false, 'closed']);
  });

  it('food laid by early counts once chapter 9 is open and somebody is at home, not before', () => {
    const early = rigOf({
      items: [chest, raw(3), cooked(3)],
      progress: { done: HALF1_DONE, counts: [] },
    });
    const [box] = early.chests;
    expect(early.place(box)).toBe('ok');
    early.put(box, 1, 3);
    early.put(box, 2, 3);
    expect([early.open(), early.has(HOME_STAGE_4)]).toEqual([CHAPTER_2.iron, false]);
    early.pose.x += 60;
    early.session.replaceProgress(FORGED);
    early.at(DAY);
    expect([early.open(), early.has(HOME_STAGE_4)]).toEqual([CHAPTER_2.before, false]);
    early.pose.x -= 60;
    early.at(DAY);
    expect([early.open(), early.has(HOME_STAGE_4)]).toEqual([CHAPTER_2.under, true]);
    expect(early.said).toEqual([ROAD_OPENS.en]);
  });

  it('stores filled only after the left lever open no road, and nobody says so (B6b)', () => {
    const late = rigOf({ flags: [...FLAGS, END_SEALED], items: [chest, raw(3), cooked(3)] });
    expect(late.place(late.chests[0])).toBe('ok');
    late.put(late.chests[0], 1, 3);
    late.put(late.chests[0], 2, 3);
    expect([late.has(HOME_STAGE_4), late.road()?.state]).toEqual([true, 'ended']);
    expect(late.said).toEqual([]);
  });

  it('another number, another list and another opening: task, hints and road follow', () => {
    const four = fullStory({ ...HALF2, stores: 4 });
    const task = four.book.tasks.find((t) => t.id === TASK_2.stores);
    const words = [task?.about, ...(task?.hints ?? [])];
    expect(words.map((w) => w?.en).join(' ')).toMatch(/four pieces.*All four pieces/);
    expect(words.map((w) => w?.de).join(' ')).toMatch(/vier Stück.*Alle vier Stück/);
    // Four are no full bag.
    expect(STORY3_FOOD_MAX).not.toBe(4);
    expect(words.map((w) => `${w?.en} ${w?.de}`).join(' ')).not.toMatch(/six|sechs|full bag|volle/);
    const rig = rigOf({ story: four, items: [chest, raw(3), cooked(3)] });
    expect(rig.place(rig.chests[0])).toBe('ok');
    rig.put(rig.chests[0], 1, 3);
    expect(rig.road()?.state).toBe('closed');
    rig.put(rig.chests[0], 2, 1);
    expect(rig.road()?.state).toBe('open');

    const road = { opens: { flag: 'road.delve' }, stops: ['delve', 'shore'] } as const;
    const early = rigOf({
      story: fullStory({ ...HALF2, road }),
      flags: [...FLAGS, 'road.delve'],
      progress: { done: HALF1_DONE, counts: [] },
    });
    expect(early.road()?.stops.map((s) => s.id)).toEqual(['delve', 'shore']);
    expect(early.said).toEqual([ROAD_OPENS.en]);
  });
});

describe('the newest words of the road', () => {
  const says = (flags: readonly string[], story: Story = STORY_3_FULL): string | undefined => {
    const ctx = mapContext({ gen: 5, flags: new Set(flags) });
    return story.newest
      ?.find((v) => !('if' in v) || !v.if || evalCondition(v.if, ctx))
      ?.lines.en.join(' ');
  };
  const NEAR_END = [...FLAGS, campBeatenFlag('count-yard')];

  it('iron, then the stores; what was left undone still comes first', () => {
    expect(says(NEAR_END)).toMatch(/^I counted small feet all night/);
    expect(says([...NEAR_END, IRON_SEEN])).toMatch(/^You carry iron\. Merrin/);
    const all = [...NEAR_END, IRON_SEEN, HOME_STAGE_4];
    expect(says(all)).toMatch(/^Your box is heavy/);
    expect(says(all.filter((f) => f !== BOWL_FED))).toMatch(/still cold/);
    // The open gate is the latest event of all (B4).
    expect(says([...all, GATE_OPEN])).toMatch(/^My gate is open\..*Go home\. Sleep\./);
    // Only the two ends go before them (B6a, B6b).
    const ends = END_EVENTS.length;
    expect(STORY_3_FULL.newest?.slice(0, ends)).toEqual(END_EVENTS);
    expect(STORY_3_FULL.newest?.slice(ends, ends + HALF1_REMINDERS.length)).toEqual(
      HALF1_REMINDERS,
    );
  });

  it('whoever carries an iron sword is felt', () => {
    const rig = rigOf({ items: [{ item: Item.IRON_SWORD, count: 1 }] });
    expect(rig.has(IRON_SEEN)).toBe(true);
    expect(rigOf().has(IRON_SEEN)).toBe(false);
  });
});

describe('level 6 and the night after (AC3.4, AC3.5)', () => {
  it('emberglass and the iron block come with level 6, no sooner', () => {
    const tables = storyTables(STORY_3_FULL);
    const { record } = rigOf().session;
    const recipes = RECIPES.filter((r) => ['emberglass', 'iron_block'].includes(r.name));
    expect(recipes).toHaveLength(2);
    const [, , , , , six] = tables.levels;
    for (const { id } of recipes) {
      expect(recipeUnlocked(id, { ...record, xp: (six ?? 0) - 1 }, FORGED, tables)).toBe(false);
      expect(recipeUnlocked(id, { ...record, xp: six ?? 0 }, FORGED, tables)).toBe(true);
    }
  });

  it('by night the finished home allows the sleep, and it is a whole one', () => {
    const site = lowfireSite(STORY_3_FULL);
    const { world } = site;
    // The small ones still come: without the ring nobody sleeps.
    expect(restAllowed(LOWFIRE_GROUND, site)).toBe(false);
    for (const d of LOWFIRE_GROUND.ring)
      world.setBlock(...torchCell(LOWFIRE_GROUND, world, d), Block.TORCH);
    expect(restAllowed(LOWFIRE_GROUND, site)).toBe(true);
    const rig = rigOf({ world, flags: [...FLAGS, HOME_STAGE_4, 'midnight.done'] });
    rig.session.replaceRecord({ ...rig.session.record, xp: 395, health: 5 });
    rig.at(0.6);
    const rest = { kind: 'rest', x: BX, y: BY, z: BZ } as const;
    // The list opens with a use that only binds; "Sleep" on it is the plain rest.
    expect(rig.submit({ ...rest, bind: true })).toBe('ok');
    expect(rig.session.record.health).toBe(5);
    expect(rig.submit(rest)).toBe('ok');
    expect(rig.rests.at(-1)).toBe('resting');
    expect(rig.session.record.health).toBe(30);
    expect(world.verifyLight()).toBe(0);
  });
});

it('the lab’s torches of `story-3-stores` are the whole ring of Lowfire', () => {
  const scenario = SCENARIOS.find((s) => s.id === 'story-3-stores');
  const { world } = lowfireSite(STORY_3_FULL);
  const [fx, fy, fz] = landMarker('shore.floor', STORY_3_FULL).from;
  const torches = (scenario?.blocks ?? []).flatMap((b) =>
    'at' in b && b.block === Block.TORCH ? [String([fx + b.at.x, fy + b.at.y, fz + b.at.z])] : [],
  );
  const ring = LOWFIRE_GROUND.ring.map((d) => String(torchCell(LOWFIRE_GROUND, world, d)));
  expect(torches.sort()).toEqual(ring.sort());
});
