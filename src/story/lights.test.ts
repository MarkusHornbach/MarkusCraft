// Story 3 A2: how bright a marker is, from which world, and what the story check wants of `lightAt` and `anyIn`.
import { describe, expect, it } from 'vitest';
import { STORY_LIGHT_CELLS_MAX } from '../game/config';
import { packLight } from '../world/light/lightRules';
import { checkStory } from './check';
import { type Condition, evalCondition } from './conditions';
import { type LightSource, StoryLights } from './lights';
import type { StoryLayout } from './layout';
import type { Story } from './story';
import { enOnlyText } from '../text/text';
import { KIT_DARK } from './testStories';
import { mapContext } from '../testing/mapContext';

const DAY = 0.25;
const NIGHT = 0.75;

const layout: StoryLayout = {
  placed: [],
  markers: new Map([['door.light', { from: [0, 5, 0], to: [1, 6, 0], closed: false }]]),
  areas: [],
  filled: [],
  start: [0, 0, 0],
  errors: [],
};

/** A world with `cells` lit, `sky` light everywhere else, and `dark` cells it does not know. */
const world = (
  cells: Record<string, number> = {},
  o: { sky?: number; unknown?: string } = {},
): LightSource => ({
  getLight: (x, y, z) => {
    const key = `${x},${y},${z}`;
    return key === o.unknown ? null : packLight(o.sky ?? 0, cells[key] ?? 0);
  },
});
const at = (time: number, ...sources: LightSource[]): number | null =>
  new StoryLights(layout, sources, () => time).brightest('door.light');

describe('the light of a marker (A2)', () => {
  it('is its brightest cell, with the sky only by day', () => {
    expect(at(DAY, world())).toBe(0);
    expect(at(DAY, world({ '1,6,0': 3, '0,5,0': 1 }))).toBe(3);
    expect(at(DAY, world({}, { sky: 9 }))).toBe(9);
    expect(at(NIGHT, world({}, { sky: 9 }))).toBe(0);
    expect(at(NIGHT, world({ '1,5,0': 2 }, { sky: 9 }))).toBe(2);
  });

  it('comes whole from the first world that knows every cell', () => {
    const own = world({ '0,5,0': 4 }, { unknown: '1,6,0' });
    expect(at(DAY, own)).toBeNull();
    expect(at(DAY, own, world({ '0,5,0': 7 }))).toBe(7);
    expect(at(DAY, world(), world({ '0,5,0': 7 }))).toBe(0);
    expect(at(DAY)).toBeNull();
    expect(new StoryLights(layout, [world()], () => DAY).brightest('no.marker')).toBeNull();
  });

  it('makes neither bound true where it is not known', () => {
    const rules: Condition[] = [
      { lightAt: 'door.light', atMost: 14 },
      { lightAt: 'door.light', atLeast: 1 },
    ];
    const none = { ...mapContext({}), light: { brightest: () => null } };
    for (const rule of rules) expect(evalCondition(rule, none)).toBe(false);
  });
});

describe('checkStory: lightAt and anyIn (A2)', () => {
  const errors = (when: Condition, patch: Partial<Story> = {}): string =>
    checkStory({
      ...KIT_DARK,
      triggers: [...KIT_DARK.triggers, { id: 'x', when, set: ['x.done'] }],
      ...patch,
    }).errors.join('\n');
  const dark: Condition = { lightAt: 'dark.light-2', atMost: 0 };

  it('takes known markers and areas, and anyIn under a not', () => {
    expect(errors(dark)).toBe('');
    expect(errors({ lightAt: 'dark.light-2', atLeast: 1 })).toBe('');
    expect(errors({ anyIn: 'hall' })).toBe('');
    expect(errors({ not: { anyIn: 'hall' } })).toBe('');
  });

  it('refuses unknown names, too many cells and bounds that always hold', () => {
    expect(errors({ lightAt: 'dark.no', atMost: 0 })).toContain('unknown marker "dark.no"');
    expect(errors({ lightAt: 'dark.hall', atMost: 0 })).toContain(
      `more than ${STORY_LIGHT_CELLS_MAX} cells`,
    );
    for (const bound of [{ atMost: 15 }, { atMost: -1 }, { atMost: 0.5 }, { atLeast: 0 }])
      expect(errors({ lightAt: 'dark.light-2', ...bound } as Condition)).toContain('needs atMost');
    const both = { lightAt: 'dark.light-2', atMost: 0, atLeast: 1 };
    expect(errors(both)).toContain('takes one bound');
    expect(errors({ anyIn: 'nowhere' })).toContain('unknown area "nowhere"');
  });

  it('refuses a not over lightAt, which unknown light would make true', () => {
    expect(errors({ not: { any: [dark, { flag: 'supply.taken' }] } })).toContain(
      'not over lightAt',
    );
  });

  it('wants the marker in a dark area that is always there, in stories with rooms', () => {
    expect(errors(dark, { rooms: true })).not.toContain('is in no dark area');
    expect(errors(dark, { rooms: true, dark: [] })).toContain('is in no dark area');
    const later = (KIT_DARK.dark ?? []).map((d) => ({ ...d, when: { flag: 'supply.taken' } }));
    expect(errors(dark, { rooms: true, dark: later })).toContain('is in no dark area');
    expect(errors(dark, { dark: [] })).toBe('');
  });

  it('refuses both where nobody looks at the light or the players', () => {
    for (const [rule, name] of [
      [dark, 'lightAt'],
      [{ anyIn: 'hall' }, 'anyIn'],
    ] as const) {
      const zone = KIT_DARK.areas.map((a) => ({ ...a, protect: rule }));
      expect(errors(rule, { areas: zone })).toContain(`${name} only where the session looks`);
      expect(
        errors(rule, { dark: (KIT_DARK.dark ?? []).map((d) => ({ ...d, when: rule })) }),
      ).toContain(`${name} only where the session looks`);
    }
    for (const rule of [dark, { anyIn: 'hall' }]) {
      const name = 'anyIn' in rule ? 'anyIn' : 'lightAt';
      const only = `${name} only through a trigger's flag`;
      const feeds = [{ at: 'dark.light-3', block: 6, when: rule, sets: ['x.done'] }];
      expect(errors(dark, { feeds })).toContain(`feed "dark.light-3": ${only}`);
      const says = {
        part: enOnlyText('Part.'),
        full: enOnlyText('Full.'),

        dark: enOnlyText('Dark.'),
      };
      const sleep = {
        part: 0.5,
        home: 'hall',
        full: rule,
        marks: [{ when: rule, sets: [] }],
        says,
      };
      const text = errors(dark, { rules: { sleep: { ...sleep, midnight: { when: rule } } } });
      for (const part of ['full', 'mark', 'midnight'])
        expect(text).toContain(`sleep ${part}: ${only}`);
    }
    const appearing = [{ id: 'a', at: 'dark.light-3', block: 0, when: dark }];
    expect(errors(dark, { appearing })).toContain("lightAt only through a trigger's flag");
  });
});
