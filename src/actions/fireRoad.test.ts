// Story 3 A3: the bowls of a fire road: which are known (AC3.4), and what a story may say of them.
import { describe, expect, it } from 'vitest';
import { checkStory } from '../story/check';
import { layoutOf } from '../story/baseLayout';
import { type RoadReader, type StoryFireRoad, roadList } from '../story/fireRoad';
import { type Story, settableFlags } from '../story/story';
import { FIRST_HALF } from '../story/story3/half1';
import { STORY_3 } from '../story/story3/story3';
import { KIT_ROAD } from '../story/testStories';
import { roadCell, roadRig, roadWorld } from '../testing/roadSite';
import type { HelpText } from '../text/text';
import { Block } from '../world/blocks';

type Rig = ReturnType<typeof roadRig>;
const known = (rig: Rig): string[] => rig.session.fireRoad()?.stops.map((s) => s.id) ?? [];
const use = (rig: Rig, name: string): void => {
  const [x, y, z] = roadCell(name);
  rig.goTo(name, 1);
  expect(rig.submit({ kind: 'rest', x, y, z }).ok).toBe(true);
};

describe('the bowls somebody knows (AC3.4)', () => {
  it('a bowl is known once it was used, also before the road opens', () => {
    const rig = roadRig();
    expect(rig.session.fireRoad()).toEqual({ state: 'closed', stops: [] });
    use(rig, 'yard.fire');
    expect(rig.has('road.yard')).toBe(true);
    expect(known(rig)).toEqual(['yard']);
    expect(rig.session.fireRoad()?.state).toBe('closed');
  });

  it('the bowl behind the shut door is not named before its use, whatever else is known', () => {
    const rig = roadRig({ flags: ['larder.full', 'road.far', 'road.yard'] });
    // The door stands open now, and still nobody was there.
    expect(rig.world.getBlock(...roadCell('yard.door'))).toBe(Block.AIR);
    expect(rig.session.fireRoad()?.state).toBe('open');
    expect(known(rig)).toEqual(['yard', 'far']);
    use(rig, 'yard.hall-fire');
    expect(known(rig)).toEqual(['yard', 'far', 'hall']);
  });

  it('names a bowl by its condition alone, in a world that never wrote its flag', () => {
    const rig = roadRig({ flags: ['larder.full'] });
    expect(rig.has('road.yard')).toBe(false);
    expect(known(rig)).toEqual(['yard']);
  });

  it('leaves out a bowl that does not burn, also far from everybody', () => {
    const world = roadWorld();
    const [x, y, z] = roadCell('far.fire');
    const rig = roadRig({ world, flags: ['larder.full', 'road.far'] });
    expect(known(rig)).toEqual(['yard', 'far']);
    world.setBlock(x, y, z, Block.AIR);
    expect(known(rig)).toEqual(['yard']);
  });

  it("a campfire of one's own is no stop", () => {
    const rig = roadRig({ items: [{ item: Block.CAMPFIRE, count: 1 }] });
    const [x, y, z] = roadCell('yard.stand');
    rig.goTo('yard.stand', 0, 1);
    expect(rig.submit({ kind: 'place', x, y, z, slot: 0 }).ok).toBe(true);
    expect(rig.submit({ kind: 'rest', x, y, z }).ok).toBe(true);
    expect([...rig.session.flags].filter((f) => f.startsWith('road.'))).toEqual([]);
  });

  it("a finished first half's world knows exactly the bowls named by `known`", () => {
    const say = (en: string, de: string): HelpText => ({ en, de });
    const stops: StoryFireRoad['stops'] = [
      {
        id: 'shore',
        at: 'shore.fire',
        name: say('One', 'Eins'),
        known: { flag: 'bowl.fed' },
      },
      {
        id: 'gate',
        at: 'gate.fire',
        name: say('Two', 'Zwei'),
        known: { flag: 'fire.near-used' },
      },
    ];
    const withRoad = (list: StoryFireRoad['stops']): Story => ({
      ...STORY_3,
      fireRoad: { when: { flag: 'bowl.fed' }, stops: list },
    });
    expect(checkStory(withRoad(stops))).toEqual({ ok: true, errors: [], warnings: [] });
    const world = roadWorld(undefined, STORY_3, 'shore.fire');
    const knownWith = (list: StoryFireRoad['stops'], flags: string[]): string[] =>
      known(roadRig({ story: withRoad(list), world, flags, at: 'shore.fire' }));
    // Every flag a world of the first half can have; none of them is the road's.
    const flags = [
      ...settableFlags(FIRST_HALF).filter((f) => !f.startsWith('midnight.')),
      'fire.near-used',
    ];
    expect(flags.filter((f) => f.startsWith('road.'))).toEqual([]);
    expect(knownWith(stops, flags)).toEqual(['shore', 'gate']);
    expect(knownWith([stops[0], { ...stops[1], known: undefined }], flags)).toEqual(['shore']);
    expect(knownWith(stops, ['bowl.fed'])).toEqual(['shore']);
  });
});

const road = KIT_ROAD.fireRoad as StoryFireRoad;

describe('the list a bowl opens (Story 3 A4)', () => {
  const FIRES = road.stops.map((s) => roadCell(s.at).join());
  /** The list at a marker with these flags; `out` is a bowl that does not burn. */
  const list = (at: string, flags: readonly string[], out = ''): string[] | null => {
    const has = (flag: string): boolean => flags.includes(flag);
    const read: RoadReader = {
      holds: (rule) => 'flag' in rule && has(rule.flag),
      hasFlag: has,
      block: (...cell) =>
        FIRES.includes(cell.join()) && cell.join() !== (out && roadCell(out).join())
          ? Block.CAMPFIRE
          : Block.AIR,
    };
    const shown = roadList(road, layoutOf(KIT_ROAD), read, ...roadCell(at));
    return shown && [shown.here.id, ...shown.stops.map((s) => s.id)];
  };
  const open = ['larder.full'];

  it('names the bowl one stands at first of all, then the known ones in the order of the story', () => {
    expect(list('far.fire', [...open, 'road.far'])).toEqual(['far', 'yard', 'far']);
    // A bowl nobody used yet: this use makes it known.
    expect(list('yard.hall-fire', open)).toEqual(['hall', 'yard', 'hall']);
  });

  it('is no list where the use does what it always did', () => {
    // The road is shut, it has ended, no other bowl is known or burns, or this is no bowl of it.
    expect(list('yard.fire', ['road.far'])).toBeNull();
    expect(list('yard.fire', [...open, 'road.far', 'road-end.pulled'])).toBeNull();
    expect(list('yard.fire', open)).toBeNull();
    expect(list('yard.fire', [...open, 'road.far'], 'far.fire')).toBeNull();
    expect(list('yard.stand', [...open, 'road.far'])).toBeNull();
  });
});

const errors = (patch: Partial<StoryFireRoad>, story: Partial<Story> = {}): string =>
  checkStory({ ...KIT_ROAD, ...story, fireRoad: { ...road, ...patch } }).errors.join('\n');
/** The road with its last stop changed. */
const last = (patch: Partial<StoryFireRoad['stops'][number]>): string =>
  errors({ stops: road.stops.map((s, i) => (i === 2 ? { ...s, ...patch } : s)) });

describe('checkStory and the fire road', () => {
  it('passes kit-road without a warning', () => {
    expect(checkStory(KIT_ROAD)).toEqual({ ok: true, errors: [], warnings: [] });
  });

  it.each([
    ['one stop alone', () => errors({ stops: road.stops.slice(0, 1) }), 'needs 2–16 stops'],
    ['a stop twice', () => last({ id: 'yard' }), 'listed twice'],
    ['a bad id', () => last({ id: 'The Hall' }), 'bad id'],
    ['an id too long for its flag', () => last({ id: 'h'.repeat(38) }), 'bad id'],
    ['no name', () => last({ name: { en: '', de: 'Die Halle' } }), 'its name'],
    ['a long name', () => last({ name: { en: 'x'.repeat(25), de: 'x' } }), 'its name'],
    ['an unknown marker', () => last({ at: 'yard.nowhere' }), 'no marker of one cell'],
    ['a marker of many cells', () => last({ at: 'yard.hall' }), 'no marker of one cell'],
    ['a place without a fire', () => last({ at: 'yard.stand' }), 'no fire at'],
    ['one bowl for two stops', () => last({ at: 'yard.fire' }), 'the same bowl'],
    ['an unknown flag', () => errors({ when: { flag: 'nobody.sets' } }), 'unknown flag'],
    ["one player's own state", () => errors({ when: { hasItem: 1 } }), 'player leaf'],
    [
      'what no screen knows',
      () => last({ known: { foodIn: 'larder', atLeast: 1 } }),
      'only where the session looks',
    ],
    [
      'an end by the time of day',
      () => errors({ ended: { when: { time: [0, 0.5] }, say: { en: 'x', de: 'x' } } }),
      'not watched',
    ],
    [
      'an end without words',
      () => errors({ ended: { when: { always: true }, say: { en: ' ', de: 'x' } } }),
      'bad words',
    ],
    ['no campfires', () => errors({}, { campfires: false }), 'no campfires'],
    [
      'a bowl somebody can break',
      () => errors({}, { areas: KIT_ROAD.areas.map(({ protect: _, ...a }) => a) }),
      'not in a protected area',
    ],
    [
      'a trigger that says a bowl was used',
      () =>
        errors(
          {},
          {
            triggers: [
              ...KIT_ROAD.triggers,
              { id: 'x', when: { always: true }, set: ['road.hall'] },
            ],
          },
        ),
      'only the use of its bowl',
    ],
  ])('refuses %s', (_, problems, words) => {
    expect(problems()).toContain(words);
  });
});
