// Kit 1a AC1.2: checkStory passes every story and refuses each broken case on its own.
import { describe, expect, it } from 'vitest';
import { SEA_LEVEL, SIGN_TEXTS_MAX, STORY_SAY_MAX } from '../game/config';
import { Item } from '../items/items';
import { SpeciesId } from '../creatures/species';
import { Block } from '../world/blocks';
import { STORY_3 } from './story3/story3';
import { getTerrain } from '../world/generation/terrain';
import { layoutOf } from './baseLayout';
import { checkStory } from './check';
import { STORIES, type Story } from './story';
import type { Condition } from './conditions';
import type { SleepRules, StoryRules } from './rules';
import {
  KIT_ALL,
  KIT_BODY,
  KIT_DARK,
  KIT_FLAGS,
  KIT_GUIDE,
  KIT_HOME,
  KIT_PLATES,
  KIT_SITES,
} from './testStories';
import { GUIDE_ABOUT_MAX, GUIDE_HINT_MAX, GUIDE_LONG_MAX, GUIDE_NOTICE_MAX } from '../game/config';
import { enOnlyLines, enOnlyText } from '../text/text';

/** A copy of kit-flags with changes, a fresh object (the tables cache is per object). */
function variant(patch: Partial<Story>): Story {
  return { ...KIT_FLAGS, ...patch };
}

function errorsOf(story: Story): string[] {
  return checkStory(story).errors;
}

describe('checkStory', () => {
  it('Kit 1a AC1.2 passes every entry of STORIES without warnings', () => {
    expect(STORIES.length).toBeGreaterThanOrEqual(2);
    const ids = new Set<string>();
    for (const story of STORIES) {
      expect(ids.has(story.id), story.id).toBe(false);
      ids.add(story.id);
      const check = checkStory(story);
      expect(check.errors, story.id).toEqual([]);
      expect(check.warnings, story.id).toEqual([]);
    }
  });

  it('Kit 1a AC1.2 refuses an unknown flag read', () => {
    const story = variant({
      triggers: [
        ...KIT_FLAGS.triggers,
        { id: 'x', when: { flag: 'nobody.sets' }, set: ['b.done'] },
      ],
    });
    expect(errorsOf(story).join('\n')).toContain('unknown flag "nobody.sets"');
  });

  it('Kit 1b: a protect condition is checked like a trigger condition', () => {
    const story = variant({
      areas: [
        ...KIT_FLAGS.areas,
        {
          id: 'yard',
          boxes: [{ from: [0, 0, 0], to: [3, 63, 3] }],
          protect: { all: [{ flag: 'nobody.sets' }, { inArea: 'nowhere' }] },
        },
      ],
    });
    const text = errorsOf(story).join('\n');
    expect(text).toContain('area "yard" protect: unknown flag "nobody.sets"');
    expect(text).toContain('area "yard" protect: unknown area "nowhere"');
    const fine = variant({
      areas: [
        ...KIT_FLAGS.areas,
        {
          id: 'yard',
          boxes: [{ from: [0, 0, 0], to: [3, 63, 3] }],
          protect: { not: { flag: 'b.done' } },
        },
      ],
    });
    expect(errorsOf(fine)).toEqual([]);
  });

  it('Kit 1a AC1.2 refuses a flag task whose flag is never set', () => {
    const tasks = KIT_FLAGS.book.tasks.map((t) => (t.id === 1003 ? { ...t, flag: 'never' } : t));
    const story = variant({ book: { ...KIT_FLAGS.book, tasks } });
    expect(errorsOf(story).join('\n')).toContain('flag "never" is never set');
  });

  it('Kit 1a AC1.2 refuses an unknown area, task and item', () => {
    const story = variant({
      triggers: [
        ...KIT_FLAGS.triggers,
        { id: 'x', when: { inArea: 'nowhere' }, set: ['b.done'] },
        { id: 'y', when: { taskDone: 9999 }, set: ['b.done'] },
        { id: 'z', when: { hasItem: 60000 }, set: ['b.done'] },
        // Polish 5 AC1.4: a hunt leaf naming an unknown species.
        { id: 'w', when: { huntReached: 99 }, set: ['b.done'] },
      ],
    });
    const text = errorsOf(story).join('\n');
    expect(text).toContain('unknown species 99');
    expect(text).toContain('unknown area "nowhere"');
    expect(text).toContain('unknown task 9999');
    expect(text).toContain('unknown item 60000');
  });

  it('Kit 1a AC1.2 refuses a self-cancelling trigger', () => {
    const story = variant({
      triggers: [
        ...KIT_FLAGS.triggers,
        { id: 'x', when: { not: { flag: 'b.done' } }, set: ['b.done'] },
      ],
    });
    expect(errorsOf(story).join('\n')).toContain('cancels its own condition');
    const clearing = variant({
      triggers: [...KIT_FLAGS.triggers, { id: 'x', when: { flag: 'b.done' }, clear: ['b.done'] }],
    });
    expect(errorsOf(clearing).join('\n')).toContain('cancels its own condition');
  });

  it('Kit 1a AC1.2 refuses a set/clear cycle', () => {
    const story = variant({
      triggers: [
        ...KIT_FLAGS.triggers,
        { id: 'on', when: { not: { flag: 'b.done' } }, set: ['x.on'] },
        { id: 'off', when: { flag: 'x.on' }, clear: ['x.on'], set: ['b.done'] },
        { id: 'reset', when: { flag: 'b.done' }, clear: ['b.done', 'x.on'] },
      ],
    });
    expect(errorsOf(story).join('\n')).toContain('set/clear cycle');
  });

  it('Kit 1a AC1.2 refuses a book that fails checkTables', () => {
    const tasks = [
      ...KIT_FLAGS.book.tasks,
      {
        id: 1004,
        chapter: 77,
        label: enOnlyText('Test task: lost'),
        type: 'craft' as const,
        target: Item.COAL,
        count: 1,
        xp: 1,
      },
    ];
    const story = variant({ book: { ...KIT_FLAGS.book, tasks } });
    expect(errorsOf(story).join('\n')).toContain('book: task 1004');
  });

  it('Kit 1a AC1.2 refuses a task id below 1000', () => {
    const tasks = KIT_FLAGS.book.tasks.map((t) => (t.id === 1000 ? { ...t, id: 999 } : t));
    const story = variant({ book: { ...KIT_FLAGS.book, tasks } });
    expect(errorsOf(story).join('\n')).toContain('task 999 is below 1000');
  });

  it('Kit 1a ids, limits and the warning list', () => {
    const text = errorsOf(
      variant({
        id: 'Bad Id',
        version: 0,
        resetBelow: 5,
        time: 1,
        start: { at: [0, 200, 0], yaw: 0 },
      }),
    ).join('\n');
    for (const part of [
      'bad story id',
      'bad story version',
      'bad resetBelow',
      'bad time',
      'bad start cell',
    ]) {
      expect(text).toContain(part);
    }
    const unread = variant({
      triggers: [...KIT_FLAGS.triggers, { id: 'x', when: { inArea: 'area-a' }, set: ['lonely'] }],
    });
    expect(checkStory(unread).warnings).toEqual(['flag "lonely" is set but never read']);
  });

  it('Story 1a AC1.2 refuses a say over STORY_SAY_MAX, empty or with a line break', () => {
    const say = (text: string) =>
      variant({
        triggers: KIT_FLAGS.triggers.map((t, i) => (i === 0 ? { ...t, say: enOnlyText(text) } : t)),
      });
    expect(errorsOf(say('A door opens somewhere.'))).toEqual([]);
    expect(errorsOf(say('x'.repeat(STORY_SAY_MAX)))).toEqual([]);
    for (const bad of ['x'.repeat(STORY_SAY_MAX + 1), '', '  ', 'two\nlines']) {
      expect(errorsOf(say(bad)).join('\n'), JSON.stringify(bad)).toContain('say must be');
    }
  });

  it('Story 1a AC1.3 checks blockAt: marker, block id, and where it may stand', () => {
    const trig = (when: Story['triggers'][number]['when']) =>
      variant({ triggers: [...KIT_FLAGS.triggers, { id: 'x', when, set: ['b.done'] }] });
    expect(errorsOf(trig({ blockAt: [1, 54, 0], block: Block.PLANKS }))).toEqual([]);
    expect(errorsOf(trig({ blockAt: 'nowhere.a', block: Block.PLANKS })).join('\n')).toContain(
      'unknown marker "nowhere.a"',
    );
    expect(errorsOf(trig({ blockAt: [1, 54, 0], block: Block.WATER })).join('\n')).toContain(
      'placeable block',
    );
    const rule = { blockAt: [1, 54, 0], block: Block.PLANKS } as const;
    const camp = variant({
      camps: [{ id: 'c', species: SpeciesId.TUFTHOP, count: 1, at: [0, 54, 0], while: rule }],
    });
    expect(errorsOf(camp).join('\n')).toContain('camp "c": blockAt only in triggers and signs');
    const mark = variant({ marks: [{ id: 'm', at: [0, 54, 0], symbol: 'flag', reveal: rule }] });
    expect(errorsOf(mark).join('\n')).toContain('mark "m": blockAt only in triggers and signs');
    const zone = variant({ areas: [{ ...KIT_FLAGS.areas[0], protect: rule }, KIT_FLAGS.areas[1]] });
    expect(errorsOf(zone).join('\n')).toContain('blockAt only in triggers and signs');
  });

  it('Trial 1a checks open cells, plates, appearing blocks and rules', () => {
    const plates = (patch: Partial<Story>): string =>
      errorsOf({ ...KIT_PLATES, ...patch }).join('\n');
    const zone = KIT_PLATES.areas[0];
    const open = (list: NonNullable<Story['areas'][number]['open']>): string =>
      plates({ areas: [{ ...zone, open: list }] });
    expect(plates({})).toBe('');
    expect(open([{ at: [100, 60, 0], blocks: 'any' }])).toContain('lies outside it');
    expect(open([{ at: 'yard.on-a', blocks: [] }])).toContain('needs placeable blocks');
    expect(open([{ at: 'yard.nothing', blocks: 'any' }])).toContain('unknown open cell');
    const twice = { at: 'yard.on-a', blocks: 'any' } as const;
    expect(open([twice, twice])).toContain('is listed twice');
    expect(plates({ areas: [{ ...zone, protect: undefined }] })).toContain('is not protected');

    const trig = (when: Story['triggers'][number]['when']): string =>
      plates({ triggers: [...KIT_PLATES.triggers, { id: 'x', when, set: ['b.pressed'] }] });
    expect(trig({ pressed: 'yard.a' })).toBe('');
    expect(trig({ not: { pressed: 'yard.a' } })).toBe('');
    expect(trig({ pressed: 'yard.nothing' })).toContain('unknown marker "yard.nothing"');
    expect(trig({ pressed: 'yard.gate' })).toContain('no plate at "yard.gate"');
    const camp = { id: 'c', species: SpeciesId.TUFTHOP, count: 1, at: [0, 54, 0] } as const;
    expect(plates({ camps: [{ ...camp, while: { pressed: 'yard.a' } }] })).toContain(
      'pressed only in triggers, signs and appearing',
    );

    const more = (entry: Partial<NonNullable<Story['appearing']>[number]>): string =>
      plates({
        appearing: [
          ...(KIT_PLATES.appearing ?? []),
          { id: 'x', at: 'yard.gate', block: Block.STONE, when: { always: true }, ...entry },
        ],
      });
    expect(more({})).toBe('');
    expect(more({ id: 'door' })).toContain('is listed twice');
    expect(more({ at: 'yard.nothing' })).toContain('unknown marker');
    expect(more({ at: 'yard.door' })).toContain('also belongs to "door"');
    expect(more({ at: [100, 60, 0] })).toContain('is not in a protected area');
    expect(more({ at: 'yard.on-a' })).toContain('in or under an open cell');
    expect(more({ block: Block.CHEST })).toContain('cannot show block');
    expect(more({ when: { level: 2 } })).toContain('reads a player leaf (level)');
    expect(more({ when: { blockAt: 'yard.stone-a', block: Block.STONE } })).toContain(
      'reads an appearing cell',
    );

    expect(plates({ rules: { regenIntervalMs: 120_000 } })).toBe('');
    expect(plates({ rules: { regenIntervalMs: 0 } })).toContain('bad regenIntervalMs');
    expect(plates({ rules: { toolDamage: 1, stuckMs: 4000 } })).toBe('');
    expect(plates({ rules: { toolDamage: 0, stuckMs: 1.5 } })).toBe('bad toolDamage\nbad stuckMs');
  });

  it('Trial 1b checks closed grounds, a camp at its own height and campBeaten', () => {
    const gate = layoutOf(KIT_PLATES).markers.get('yard.gate')?.from ?? [0, 0, 0];
    const camp = {
      id: 'pit',
      species: SpeciesId.SNARLSTUMP,
      count: 2,
      at: 'yard.gate',
      ground: 'yard-zone',
      height: 'marker',
    } as const;
    const base = KIT_PLATES.triggers;
    const won = { id: 'x', when: { campBeaten: 'pit' }, set: ['b.pressed'] } as const;
    const errors = (patch: Partial<Story>): string =>
      checkStory({ ...KIT_PLATES, camps: [camp], ...patch }).errors.join('\n');
    expect(gate[1]).toBeGreaterThan(0);
    expect(errors({ triggers: [...base, won] })).toBe('');
    expect(errors({ camps: [{ ...camp, ground: 'nowhere' }] })).toContain('unknown ground');
    expect(errors({ camps: [{ ...camp, at: [90, 54, 90] }] })).toContain('outside its ground');
    expect(errors({ camps: [{ ...camp, species: SpeciesId.TUFTHOP }] })).toContain(
      'a ground needs a hostile species',
    );
    expect(errors({ camps: [{ ...camp, id: 'p'.repeat(30) }] })).toContain('too long');
    // Only a camp with a ground can be beaten, and nothing but the fight writes its flag.
    expect(errors({ camps: [{ ...camp, ground: undefined }], triggers: [...base, won] })).toContain(
      'no camp "pit" with a ground',
    );
    const forged = { id: 'y', when: { always: true }, set: ['camp.pit.beaten'] } as const;
    expect(errors({ triggers: [...base, forged] })).toContain("is a beaten camp's");
  });

  it('Story rooms AC1.10 refuses a negated player leaf in a trigger, not in a sign or protect', () => {
    const negated = variant({
      triggers: [
        ...KIT_FLAGS.triggers,
        {
          id: 'outside',
          when: { all: [{ flag: 'a.done' }, { not: { any: [{ inArea: 'a' }, { level: 2 }] } }] },
          set: ['b.done'],
        },
      ],
    });
    const errors = errorsOf(negated).join('\n');
    expect(errors).toContain('trigger "outside": not over a player leaf (inArea)');
    expect(errors).toContain('trigger "outside": not over a player leaf (level)');
    // A negated flag stays allowed (every story's gate uses it).
    expect(errorsOf(KIT_ALL)).toEqual([]);
    // Sign texts and protect may negate player leaves: they are judged for one player.
    const zone = KIT_ALL.areas[2];
    const perPlayer: Story = {
      ...KIT_ALL,
      areas: [
        KIT_ALL.areas[0],
        KIT_ALL.areas[1],
        { ...zone, protect: { not: { hasItem: Item.STONE_SWORD } } },
      ],
    };
    expect(errorsOf(perPlayer)).toEqual([]);
  });

  it('Story rooms AC1.10 refuses a player leaf in a camp while', () => {
    const camps = KIT_ALL.camps ?? [];
    const story: Story = {
      ...KIT_ALL,
      camps: [
        {
          ...camps[0],
          while: { all: [{ not: { flag: 'gate.open' } }, { hasItem: Item.STONE_SWORD }] },
        },
      ],
    };
    expect(errorsOf(story)).toContain('camp "yard-camp": while reads a player leaf (hasItem)');
  });

  it('Story rooms a 6.4 refuses a sign with more than SIGN_TEXTS_MAX texts', () => {
    const signs = KIT_ALL.signs ?? [];
    const texts = Array.from({ length: SIGN_TEXTS_MAX + 1 }, (_, i) => ({
      lines: enOnlyLines([`Test text ${i}.`]),
    }));
    const story: Story = { ...KIT_ALL, signs: [{ ...signs[0], texts }] };
    expect(errorsOf(story)).toContain(`sign "old-sign": more than ${SIGN_TEXTS_MAX} texts`);
  });
});

describe('Guide 1a AC1.1: guidance texts and the guide. flags', () => {
  const guide = (patch: Partial<Story['book']>): Story => ({
    ...KIT_GUIDE,
    book: { ...KIT_GUIDE.book, ...patch },
  });
  const task0 = KIT_GUIDE.book.tasks[0];
  const withTask0 = (patch: Partial<typeof task0>): Story =>
    guide({ tasks: [{ ...task0, ...patch }, ...KIT_GUIDE.book.tasks.slice(1)] });

  it('passes kit-guide without a warning', () => {
    const c = checkStory(KIT_GUIDE);
    expect(c.errors).toEqual([]);
    expect(c.warnings).toEqual([]);
  });

  it('refuses an intro, ending, about or hint over its limit, blank, or with a line break', () => {
    const chapters = KIT_GUIDE.book.chapters;
    const long = enOnlyText('a '.repeat(GUIDE_LONG_MAX));
    expect(
      errorsOf(guide({ chapters: [{ ...chapters[0], intro: long }, chapters[1]] })).join(),
    ).toContain('intro');
    expect(errorsOf(guide({ ending: long })).join()).toContain('ending');
    expect(errorsOf(guide({ ending: enOnlyText('   ') })).join()).toContain('blank');
    expect(
      errorsOf(withTask0({ about: enOnlyText('x'.repeat(GUIDE_ABOUT_MAX + 1)) })).join(),
    ).toContain('about');
    expect(errorsOf(withTask0({ about: enOnlyText('Line\nbreak.') })).join()).toContain('control');
    const h = task0.hints as NonNullable<typeof task0.hints>;
    expect(
      errorsOf(
        withTask0({ hints: [h[0], enOnlyText('x'.repeat(GUIDE_HINT_MAX + 1)), h[2]] }),
      ).join(),
    ).toContain('hint 2');
  });

  it('refuses a first sentence of about over the notice limit', () => {
    const about = enOnlyText(`${'word '.repeat(GUIDE_NOTICE_MAX / 5 + 1).trim()}. Short.`);
    expect(errorsOf(withTask0({ about })).join()).toContain('first sentence');
  });

  it('refuses hints without an about', () => {
    expect(errorsOf(withTask0({ about: undefined })).join()).toContain('hints need an about');
  });

  it('refuses a guide. flag set, cleared, read or named by a task', () => {
    const trig = { id: 'g', when: { always: true }, set: ['guide.hint.1.1'] } as const;
    expect(errorsOf({ ...KIT_GUIDE, triggers: [...KIT_GUIDE.triggers, trig] }).join()).toContain(
      'reserved',
    );
    const read = { id: 'r', when: { flag: 'guide.x' }, set: ['meadow.done'] } as const;
    expect(errorsOf({ ...KIT_GUIDE, triggers: [...KIT_GUIDE.triggers, read] }).join()).toContain(
      'reserved',
    );
    expect(errorsOf(withTask0({ flag: 'guide.x' })).join()).toContain('reserved');
  });
});

describe('Guide 1b AC3.1: task-bound marks and buildSite targets', () => {
  const withMarks = (marks: NonNullable<Story['marks']>): Story => ({ ...KIT_GUIDE, marks });
  const at = 'pad.w1';

  it('passes a mark with tasks, and kit-sites without a warning', () => {
    expect(
      errorsOf(withMarks([{ id: 'm', at, symbol: 'flag', tasks: [1000], show: 'open' }])),
    ).toEqual([]);
    const c = checkStory(KIT_SITES);
    expect(c.errors).toEqual([]);
    expect(c.warnings).toEqual([]);
  });

  it('refuses a mark with neither tasks nor reveal, show without tasks, unknown tasks', () => {
    expect(errorsOf(withMarks([{ id: 'm', at, symbol: 'flag' }])).join()).toContain(
      'needs tasks or a reveal',
    );
    expect(
      errorsOf(
        withMarks([{ id: 'm', at, symbol: 'flag', reveal: { always: true }, show: 'open' }]),
      ).join(),
    ).toContain('show needs tasks');
    expect(errorsOf(withMarks([{ id: 'm', at, symbol: 'flag', tasks: [4] }])).join()).toContain(
      'unknown task 4',
    );
  });

  it('refuses a buildSite target on a task without a site', () => {
    const tasks = KIT_GUIDE.book.tasks.map((t) =>
      t.id === 1000 ? { ...t, mapTarget: { kind: 'buildSite' as const } } : t,
    );
    const story = { ...KIT_GUIDE, book: { ...KIT_GUIDE.book, tasks } };
    expect(errorsOf(story).join()).toContain('buildSite on a task without a building site');
    const ok = KIT_GUIDE.book.tasks.map((t) =>
      t.id === 1001 ? { ...t, mapTarget: { kind: 'buildSite' as const } } : t,
    );
    expect(errorsOf({ ...KIT_GUIDE, book: { ...KIT_GUIDE.book, tasks: ok } })).toEqual([]);
  });
});

describe('Trial 1c: the body rules are checked', () => {
  const withRules = (patch: Partial<StoryRules>): string =>
    errorsOf({ ...KIT_BODY, rules: { ...KIT_BODY.rules, ...patch } }).join('\n');
  const fire = KIT_BODY.rules?.fire;
  const death = KIT_BODY.rules?.death;
  if (!fire || !death) throw new Error('kit-body lost its rules');

  it('passes the test story', () => {
    expect(checkStory(KIT_BODY)).toEqual({ ok: true, errors: [], warnings: [] });
  });

  const text = enOnlyText;

  it.each([
    ['health per level', { healthPerLevel: 0 }],
    ['health above the cap', { healthPerLevel: 3 }],
    ['no such fuel', { fire: { ...fire, fuel: 9999 } }],
    ['fuel that is food', { fire: { ...fire, fuel: Item.RAW_MEAT } }],
    ['no heal time', { fire: { ...fire, healMs: 0 } }],
    ['an empty hint', { fire: { ...fire, hint: text('') } }],
    ['a hint too long', { fire: { ...fire, hint: text('x'.repeat(STORY_SAY_MAX + 1)) } }],
    ['no history', { death: { ...death, historyMs: 0 } }],
    ['waking dead', { death: { ...death, minHealth: 0 } }],
    ['an empty notice', { death: { ...death, says: { ...death.says, plain: text('') } } }],
    ['no food at all', { foodMax: 0 }],
  ] as const)('refuses %s', (_name, patch) => {
    expect(withRules(patch as Partial<StoryRules>)).not.toBe('');
  });
});

describe('checkStory: dark areas (Trial 1d)', () => {
  const dark = (patch: object): string =>
    checkStory({
      ...KIT_DARK,
      dark: [{ id: 'hall', area: 'hall', count: 6, ...patch }],
    }).errors.join('\n');

  it('accepts the dark hall and names every mistake', () => {
    expect(checkStory(KIT_DARK)).toEqual({ ok: true, errors: [], warnings: [] });
    expect(dark({ area: 'cellar' })).toContain('unknown area "cellar"');
    expect(dark({ count: 0 })).toContain('count must be 1–6');
    expect(dark({ count: 7 })).toContain('count must be 1–6');
    expect(dark({ id: 'Bad id' })).toContain('bad dark area id');
    const hall = { id: 'hall', area: 'hall', count: 6 };
    const twice = checkStory({ ...KIT_DARK, dark: [hall, hall] });
    expect(twice.errors.join()).toContain('listed twice');
    const huge = checkStory({
      ...KIT_DARK,
      areas: [...KIT_DARK.areas, { id: 'huge', boxes: [{ from: [0, 1, 0], to: [99, 60, 99] }] }],
      dark: [{ id: 'huge', area: 'huge', count: 6 }],
    });
    expect(huge.errors.join()).toContain('more than 60000 cells');
  });

  it('Story 3 H3: `when` reads the world alone, as a camp does', () => {
    expect(dark({ when: { flag: 'supply.taken' }, night: true, onFoot: true })).toBe('');
    expect(dark({ when: { flag: 'never.set' } })).toContain('unknown flag');
    expect(dark({ when: { hasItem: Item.COAL } })).toContain('player leaf');
    expect(dark({ when: { time: [0.5, 0] } })).toContain('not watched');
    expect(dark({ when: { blockIn: 'hall', block: Block.CHEST } })).toContain('blockIn only');
  });

  it('refuses a Murkling as a camp', () => {
    const camps = [{ id: 'm', species: 5, count: 2, at: 'dark.light-1' }];
    expect(checkStory({ ...KIT_DARK, camps }).errors.join()).toContain('dark areas only');
  });
});

describe('Story 3 H3: homes, roofs and sleep are checked', () => {
  it('passes kit-home without a warning', () => {
    expect(checkStory(KIT_HOME)).toEqual({ ok: true, errors: [], warnings: [] });
  });

  const when = (rule: Condition): string =>
    checkStory({
      ...KIT_HOME,
      triggers: [...KIT_HOME.triggers, { id: 'x', when: rule, set: ['home.done'] }],
    }).errors.join('\n');

  it('covered and blockIn: known places, numbers in range, not where nobody looks', () => {
    expect(when({ covered: 'home.floor', atLeast: 30, up: 1 })).toBe('');
    expect(when({ covered: 'home.attic', atLeast: 1, up: 8 })).toContain('unknown marker');
    expect(when({ covered: 'home.floor', atLeast: 31, up: 8 })).toContain('atLeast 1–30');
    expect(when({ covered: 'home.floor', atLeast: 0, up: 8 })).toContain('atLeast 1–30');
    expect(when({ covered: 'home.floor', atLeast: 9, up: 17 })).toContain('up 1–16');
    expect(when({ blockIn: 'attic', block: Block.CHEST })).toContain('unknown area');
    expect(when({ blockIn: 'home', block: Block.WATER })).toContain('placeable');
    expect(when({ foodIn: 'home', atLeast: 6 })).toBe('');
    expect(when({ foodIn: 'attic', atLeast: 6 })).toContain('unknown area');
    expect(when({ foodIn: 'home', atLeast: 0 })).toContain('foodIn needs atLeast 1–64');
    expect(when({ foodIn: 'home', atLeast: 65 })).toContain('foodIn needs atLeast 1–64');
    const rule = { covered: 'home.floor', atLeast: 9, up: 8 } as const;
    const zone = checkStory({
      ...KIT_HOME,
      areas: KIT_HOME.areas.map((a) => ({ ...a, protect: rule })),
    });
    expect(zone.errors.join()).toContain('covered only where the session looks');
    const fed = checkStory({
      ...KIT_HOME,
      areas: KIT_HOME.areas.map((a) => ({ ...a, protect: { foodIn: 'home', atLeast: 1 } })),
    });
    expect(fed.errors.join()).toContain('foodIn only where the session looks');
  });

  it.each([
    ['a part above all', { part: 1.5 }],
    ['an unknown home', { home: 'attic' }],
    ['full without a home', { home: undefined }],
    ['full without its words', { says: { ...KIT_HOME.rules?.sleep?.says, full: undefined } }],
    ['a mark that sets nothing', { marks: [{ when: { always: true }, sets: [] }] }],
    ['a bad flag', { marks: [{ when: { always: true }, sets: ['Bad flag'] }] }],
    ['midnight without its words', { says: { ...KIT_HOME.rules?.sleep?.says, cold: undefined } }],
    ['the words without a midnight', { midnight: undefined }],
    [
      'a mark that sets a flag of midnight',
      { marks: [{ when: { always: true }, sets: ['midnight.done'] }] },
    ],
  ])('sleep refuses %s', (_name, patch) => {
    const sleep = { ...KIT_HOME.rules?.sleep, ...patch } as SleepRules;
    expect(errorsOf({ ...KIT_HOME, rules: { ...KIT_HOME.rules, sleep } })).not.toEqual([]);
  });

  const [feed] = KIT_HOME.feeds ?? [];
  it('Story 3 H4: a bowl that also waits for its first log passes, written either way', () => {
    const unfed: Condition = { not: { flag: 'home.done' } };
    const out: Condition = { any: [{ flag: 'midnight.cold' }, unfed] };
    for (const entry of [
      { block: Block.AIR, when: out },
      { block: Block.CAMPFIRE, when: { all: [{ flag: 'home.done' }, { not: out }] } },
    ]) {
      const appearing = [{ id: 'fire', at: 'home.bowl', ...entry }];
      const feeds = [{ ...feed, when: out }];
      expect(errorsOf({ ...KIT_HOME, appearing, feeds })).toEqual([]);
    }
  });

  it.each([
    ['no log lights the bowl', { feeds: [] }, 'needs a feed'],
    ['the fire never goes out', { appearing: [] }, 'needs a fire that goes out'],
    ['a feed at an unknown place', { feeds: [{ ...feed, at: 'home.attic' }] }, 'unknown marker'],
    ['a feed anybody may build on', { feeds: [{ ...feed, at: 'home.stand' }] }, 'protected area'],
    ['a feed into a wall', { feeds: [{ ...feed, at: 'home.hearth' }] }, 'not free'],
    ['a feed of no block', { feeds: [{ ...feed, block: 256 }] }, 'placeable block'],
    ['a feed that changes nothing', { feeds: [{ ...feed, clears: [] }] }, 'changes no flag'],
    [
      'the fire goes out only sometimes',
      {
        appearing: [
          {
            id: 'f',
            at: 'home.bowl',
            block: Block.AIR,
            when: { all: [{ flag: 'midnight.cold' }, { flag: 'home.done' }] },
          },
        ],
      },
      'needs a fire that goes out',
    ],
  ])('Story 3 H4: refuses a story where %s', (_name, patch, words) => {
    expect(errorsOf({ ...KIT_HOME, ...patch }).join()).toContain(words);
  });
});

describe('checkStory: a world goes on (Story 3 A5)', () => {
  const { start, markers } = layoutOf(STORY_3);
  const shaft = markers.get('shaft.foot')?.from ?? [0, 0, 0];
  const resettle = (patch: object): string =>
    errorsOf({
      ...STORY_3,
      resettle: [{ area: 'gone-delve', below: 2, to: start, ...patch }],
    }).join('\n');
  const news = (patch: object): string =>
    errorsOf({ ...STORY_3, news: [{ version: 2, ...patch }] }).join('\n');

  it('passes the story, and a resettle to a free cell', () => {
    expect(checkStory(STORY_3)).toEqual({ ok: true, errors: [], warnings: [] });
    expect(resettle({})).toBe('');
  });

  it('refuses a resettle of an unknown area or with a version no older world is below of', () => {
    expect(resettle({ area: 'nowhere' })).toContain('resettle 1: unknown area "nowhere"');
    for (const below of [1, 3, 1.5])
      expect(resettle({ below })).toContain('resettle 1: bad version');
  });

  it('refuses a resettle to no cell, into the gone ground, into a block, or over nothing', () => {
    expect(resettle({ to: 'no.marker' })).toContain('resettle 1: no cell "no.marker"');
    expect(resettle({ to: [shaft[0], 54, shaft[2]] })).toContain('lies on ground that is gone');
    const [x, y, z] = start;
    for (const to of [
      [x, y - 1, z],
      [x, y + 3, z],
    ])
      expect(resettle({ to }), String(to)).toContain('nobody can stand at');
  });

  it('lets one stand on a deck over water, not in the water', () => {
    const land = getTerrain(STORY_3.seed, STORY_3.base);
    let x = 1000;
    while (!land.isUnderWater(x, 0)) x++;
    const deck = {
      id: 'deck',
      template: { id: 'deck', palette: { P: Block.PLANKS }, layers: [['P']] },
      at: [x, SEA_LEVEL + 2, 0],
      rotation: 0,
    } as const;
    const at = (y: number): string =>
      errorsOf({
        ...STORY_3,
        placements: [...(STORY_3.placements ?? []), deck],
        resettle: [{ area: 'gone-delve', below: 2, to: [x, y, 0] }],
      }).join('\n');
    expect(at(SEA_LEVEL + 3)).toBe('');
    expect(at(land.heightAt(x, 0) + 1)).toContain('nobody can stand at');
  });

  it("refuses news of a bad version, an unknown chapter, and a layer that is not the story's own", () => {
    expect(news({ version: 3 })).toContain('news of version 3: bad version');
    expect(news({ chapters: [1099] })).toContain('no chapter 1099 with an introduction');
    expect(news({ layers: ['places'] })).toContain('"places" is no layer of the story\'s own');
  });
});
