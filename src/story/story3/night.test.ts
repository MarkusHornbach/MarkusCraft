// Story 3 H11: the night at home on the real ground, when it begins, how it ends, and that the second half can follow.
import { beforeAll, describe, expect, it } from 'vitest';
import { SIDES, darkSpot, sideOf } from '../../health/rest';
import type { PlayerRecord } from '../../actions/playerRecord';
import { HOME_FIRST_MURKLINGS, HOME_MURKLINGS, MIDNIGHT_TIME } from '../../game/config';
import { EMPTY_PROGRESS, type WorldProgress, openChapter } from '../../progress/progress';
import { decodeWorld, encodeChunks, encodeMeta } from '../../save/saveFormat';
import { EVENING_FLAGS, LOWFIRE_GROUND } from '../../testing/homeGround';
import { darkNearBowl, restAllowed, torchCell } from '../../testing/homeRun';
import type { HomeSite } from '../../testing/homeGround';
import { landWorld, shoreRig } from '../../testing/landSite';
import { sampleMeta } from '../../testing/sampleWorld';
import { Block } from '../../world/blocks';
import { darkAreasOf } from '../dark';
import { MIDNIGHT_COLD_FLAG, MIDNIGHT_DONE_FLAG, isFlagName } from '../flags';
import { isTellCode, tellOf, tellsOfResult } from '../tells';
import { MIDNIGHT } from '../midnight';
import { type Story, storyTables } from '../story';
import { CHAPTER, TASK } from './book';
import { KEY_FOUND } from './eightStones';
import { HOME_HAUNTED, HOME_SLEPT } from './night';
import { STORY_3 } from './story3';
import { STORY_3_TRIAL } from './trial';

const G = LOWFIRE_GROUND;
const [BX, BY, BZ] = G.bowl;
const REST = { kind: 'rest', x: BX, y: BY, z: BZ } as const;
const NOTICE = 'It gets dark. Something small is moving near your home.';
const LOG = { item: Block.LOG, count: 2 };
const NIGHT = 0.6;

/** Everything of the first half done but the night. */
const DONE = storyTables(STORY_3)
  .tasks.map((t) => t.id)
  .filter((id) => id !== TASK.night);

describe('AC11.1: the light a rest at home asks for, on the real ground with the finished house', () => {
  let site: HomeSite;
  beforeAll(() => {
    site = G.site();
  });

  /** Whether one may sleep with these blocks set; they are taken away again. */
  function allowed(at: readonly (readonly [number, number])[], id: number = Block.TORCH): boolean {
    const cells = at.map((d) => torchCell(G, site.world, d));
    for (const [x, y, z] of cells) {
      expect(site.world.getBlock(x, y, z)).toBe(Block.AIR);
      site.world.setBlock(x, y, z, id);
    }
    const yes = restAllowed(G, site);
    for (const [x, y, z] of cells) site.world.setBlock(x, y, z, Block.AIR);
    return yes;
  }

  it('the bowl alone does not do, nor one torch beside it, nor four in a square', () => {
    expect(allowed([])).toBe(false);
    expect(allowed([[1, 1]])).toBe(false);
    expect(allowed([0, 2, 4, 6].map((i) => G.ring[i]))).toBe(false);
  });

  it('eight in a ring eight steps from the bowl and one beside it do (hint 3)', () => {
    expect(allowed([...G.ring, [1, 1]])).toBe(true);
    expect(allowed(G.ring)).toBe(true);
  });

  it('H13: who sets a torch where the fire says is asleep after ten at most', () => {
    const cells: (readonly [number, number, number])[] = [];
    const told: string[] = [];
    const sides: number[] = [];
    for (;;) {
      const near = darkNearBowl(G, site);
      if (near === false || told.length > 10) break;
      if (near === true) throw new Error('the fire cannot name the place');
      const spot = darkSpot(near.at[0] - BX, near.at[1] - BY, near.at[2] - BZ, near.sides);
      // Open ground, higher or lower, is neither a loft nor a cellar.
      expect(spot.level, told.join()).toBeUndefined();
      told.push(`${spot.side} ${spot.steps} (${spot.sides})`);
      sides.push(spot.sides);
      // The player walks so many steps to that side and sets a torch.
      const turn = (SIDES.indexOf(spot.side) * Math.PI) / 4;
      const d = [Math.sin(turn) * spot.steps, -Math.cos(turn) * spot.steps].map(Math.round);
      const c = torchCell(G, site.world, [d[0], d[1]]);
      cells.push(c);
      site.world.setBlock(...c, Block.TORCH);
    }
    console.log(`H13: the fire named ${told.join(', ')}`);
    for (const c of cells) site.world.setBlock(...c, Block.AIR);
    expect(told.length).toBeGreaterThan(0);
    expect(told.length).toBeLessThanOrEqual(10);
    // The count goes down to the last one, so the player sees an end.
    expect(sides).toEqual([...sides].sort((a, b) => b - a));
  });

  it('Merrin’s emberglass is a light too: four of it take the place of four torches', () => {
    const cells = [1, 3, 5, 7].map((i) => torchCell(G, site.world, G.ring[i]));
    for (const c of cells) site.world.setBlock(...c, Block.EMBERGLASS);
    expect(allowed([0, 2, 4, 6].map((i) => G.ring[i]))).toBe(true);
    for (const c of cells) site.world.setBlock(...c, Block.AIR);
    expect(site.world.verifyLight()).toBe(0);
  });
});

describe('H13: the words of a fire that names a dark place', () => {
  it('one code for a side and a distance, the same alone and in a room', () => {
    const [code, ...more] = tellsOfResult({ rest: 'dark', dark: darkSpot(6, 1, -5, 3) });
    expect([code, more]).toEqual(['sleep.dark.ne.8.3', []]);
    expect(isTellCode(code) && isFlagName(code)).toBe(true);
    expect(tellOf(code)).toMatchObject({ place: 'notice' });
    expect(tellOf(code).text(STORY_3.rules)).toEqual({
      en: 'Too dark 8 steps north-east of the fire. Set a torch there. Dark sides: 3.',
      de: '8 Schritte nordöstlich vom Feuer fehlt eine Fackel. Dunkel ist es noch in 3 Richtungen.',
    });
    // A dark cellar or loft is not looked for on the lawn.
    const below = tellsOfResult({ rest: 'dark', dark: darkSpot(8, -4, 0, 1) })[0];
    expect(below).toBe('sleep.dark.e.8.1.down');
    expect(tellOf(below).text(STORY_3.rules)).toEqual({
      en: 'Too dark below, 8 steps east of the fire. Set a torch. Dark sides: 1.',
      de: '8 Schritte östlich vom Feuer fehlt unten eine Fackel. Dunkel ist es nur noch dort.',
    });
    expect(darkSpot(0, 3, 5, 1).level).toBe('up');
    expect(darkSpot(0, -2, 5, 1).level).toBeUndefined();
    // A story without the words says what it said before; a place not known has the plain code.
    expect(tellOf(code).text(STORY_3_TRIAL.rules)).toBe(STORY_3_TRIAL.rules?.sleep?.says.dark);
    expect(tellsOfResult({ rest: 'dark' })).toEqual(['sleep.dark']);
    for (const bad of [
      'sleep.dark.x.8.1',
      'sleep.dark.n.0.1',
      'sleep.dark.n.100.1',
      'sleep.dark.n.8',
      'sleep.dark.n.8.1.in',
    ])
      expect(isTellCode(bad)).toBe(false);
  });

  it('names the eight sides as the compass has them', () => {
    const at = (dx: number, dz: number) => sideOf(dx, dz);
    expect([at(0, -9), at(9, 0), at(0, 9), at(-9, 0)]).toEqual(['n', 'e', 's', 'w']);
    expect([at(5, -5), at(5, 5), at(-5, 5), at(-5, -5)]).toEqual(['ne', 'se', 'sw', 'nw']);
  });
});

describe('AC11.3: the home is haunted from a dusk with the key on, once', () => {
  /** The key found at a time of day, then the clock: the time it is haunted from. */
  function hauntedFrom(found: number): number | null {
    const rig = shoreRig({ flags: EVENING_FLAGS.filter((f) => f !== KEY_FOUND) });
    rig.at(found);
    rig.session.changeFlags([KEY_FOUND], []);
    let from: number | null = null;
    for (let i = 0; i <= 400; i++) {
      const n = Math.round(found * 200) + i;
      rig.at((n % 200) / 200);
      if (from === null && rig.has(HOME_HAUNTED)) from = n / 200;
    }
    // Two days and nights: said once.
    expect(rig.said.filter((s) => s === NOTICE)).toHaveLength(1);
    return from;
  }

  it.each([
    ['by day', 0.3, 0.46],
    ['at dusk', 0.48, 0.48],
    ['by night: at the next day’s dusk', 0.6, 1.46],
    ['at midnight: the same', 0.9, 1.46],
  ])('found %s', (_when, found, from) => {
    expect(hauntedFrom(found)).toBeCloseTo(from, 9);
  });
});

/** The evening at home with two logs; no creature is there, so every fire gives a rest. */
const evening = (o: Parameters<typeof shoreRig>[0] = {}) =>
  shoreRig({
    flags: [...EVENING_FLAGS, HOME_HAUNTED],
    items: [LOG],
    progress: { ...EMPTY_PROGRESS, done: DONE },
    ...o,
  });

/** Murklings awake at home for the flags a rig has now. */
const awake = (rig: ReturnType<typeof shoreRig>): number[] =>
  darkAreasOf(STORY_3, rig.session.conditionContext?.())
    .filter((d) => d.area === 'home-night')
    .map((d) => d.count);

describe('stage 3: the night slept through', () => {
  it('a sleep, midnight, a log, a sleep: the task is done in the morning and the book ends', () => {
    const rig = evening();
    rig.at(NIGHT);
    expect(awake(rig)).toEqual([HOME_FIRST_MURKLINGS]);
    expect(rig.submit(REST)).toBe('ok');
    expect([MIDNIGHT_DONE_FLAG, MIDNIGHT_COLD_FLAG].map(rig.has)).toEqual([true, true]);
    expect(rig.has(HOME_SLEPT)).toBe(false);
    // From here on as on every later night (`midnightHold` holds them to fewer until the bowl burns).
    expect(awake(rig)).toEqual([HOME_MURKLINGS]);
    rig.at(MIDNIGHT_TIME);
    // The bowl is no fire now.
    expect(rig.submit(REST)).toBe('invalid');
    expect(rig.place(G.log)).toBe('ok');
    expect(rig.submit(REST)).toBe('ok');
    expect(rig.rests).toEqual(['resting', 'resting']);
    expect(rig.has(HOME_SLEPT)).toBe(true);
    expect(rig.session.progress.done).toContain(TASK.night);
    expect(openChapter(rig.session.progress, storyTables(STORY_3))).toBeNull();
    // The next nights are haunted and whole.
    rig.at(0.1);
    rig.at(NIGHT);
    expect(awake(rig)).toEqual([HOME_MURKLINGS]);
    expect(rig.submit(REST)).toBe('ok');
    expect(rig.has(MIDNIGHT_COLD_FLAG)).toBe(false);
  });

  it('with `MIDNIGHT_ON` false the first night till morning is enough', () => {
    const rig = evening({ midnight: { ...MIDNIGHT, on: false } });
    rig.at(NIGHT);
    expect(rig.submit(REST)).toBe('ok');
    expect(rig.has(HOME_SLEPT)).toBe(true);
    expect(rig.has(MIDNIGHT_DONE_FLAG)).toBe(false);
    expect(awake(rig)).toEqual([HOME_MURKLINGS]);
  });

  it('a night at home before the key was found is no stage 3', () => {
    const rig = evening({ flags: EVENING_FLAGS.filter((f) => f !== KEY_FOUND) });
    rig.at(NIGHT);
    expect(rig.submit(REST)).toBe('ok');
    expect(rig.has(HOME_SLEPT)).toBe(false);
    expect(awake(rig)).toEqual([]);
  });
});

describe('AC11.4: the second half can be added', () => {
  it('a finished world opens with one chapter more: it keeps everything, the new chapter is open', () => {
    const rig = evening({ midnight: { ...MIDNIGHT, on: false } });
    rig.at(NIGHT);
    rig.place([BX + 3, BY, BZ + 3]);
    rig.submit(REST);
    const { record, progress, flags } = rig.session;
    expect(progress.done).toHaveLength(DONE.length + 1);

    const base = sampleMeta({ mode: 'gathering' });
    const meta = encodeMeta({
      ...base,
      ...{ player: record, progress, flags: [...flags].sort(), guests: [], options: null },
      ...{ generatorVersion: 5, seed: STORY_3.seed, book: 1 },
      story: { id: STORY_3.id, version: STORY_3.version, base: STORY_3.base },
    });
    const chunks = encodeChunks(base.id, rig.world.edits, undefined, rig.world.states);
    const loaded = decodeWorld(
      JSON.parse(JSON.stringify(meta)),
      JSON.parse(JSON.stringify(chunks)) as unknown[],
    );
    if (!loaded.ok) throw new Error(loaded.error);
    const saved: { player: PlayerRecord; progress: WorldProgress; flags?: string[] } =
      loaded.value.meta;

    // What the second half will do to the story: a chapter 8 with one task.
    const first = STORY_3.book.tasks[0];
    const later: Story = {
      ...STORY_3,
      version: STORY_3.version + 1,
      book: {
        ...STORY_3.book,
        chapters: [...STORY_3.book.chapters, { ...STORY_3.book.chapters[0], id: 1008 }],
        tasks: [...STORY_3.book.tasks, { ...first, id: 1801, chapter: 1008, flag: 'delve.open' }],
      },
      triggers: [
        ...STORY_3.triggers,
        { id: 'delve-open', when: { time: [0.2, 0.3] }, set: ['delve.open'], once: true },
      ],
    };
    const world = landWorld();
    for (const [key, cells] of loaded.value.edits) world.edits.set(key, cells);
    const again = shoreRig({
      ...{ world, story: later, record: saved.player, progress: saved.progress },
      flags: saved.flags ?? [],
    });
    again.at(0.1);
    expect(again.session.record).toEqual(record);
    expect(again.session.progress).toEqual(progress);
    expect([...again.session.flags].sort()).toEqual([...flags].sort());
    expect(world.getBlock(BX + 3, BY, BZ + 3)).toBe(rig.world.getBlock(BX + 3, BY, BZ + 3));
    expect(world.getBlock(BX, BY, BZ)).toBe(Block.CAMPFIRE);
    expect(openChapter(again.session.progress, storyTables(later))?.id).toBe(1008);
    again.at(0.25);
    expect(again.session.progress.done).toEqual([...progress.done, 1801]);
    expect(again.session.record.xp).toBe(record.xp + first.xp);
    expect(CHAPTER.feet).toBeLessThan(1008);
  });
});
