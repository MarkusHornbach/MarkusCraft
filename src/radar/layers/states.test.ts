// Map 1a AC1.3, Polish 5 AC1.2–AC1.7: layer states (hidden, revealed, forced; Creative; dev) and the notice diff.
import { describe, expect, it } from 'vitest';
import type { ProgressOutcome } from '../../progress/progress';
import { doneBefore, mapContext, task } from '../../testing/mapContext';
import { MAP_LAYERS, type MapLayer } from './catalogue';
import type { MapContext, MapRule } from './rules';
import { TASKS } from '../../progress/tables';
import { SpeciesId } from '../../creatures/species';
import { storyTables } from '../../story/story';
import { STORY_2 } from '../../story/story2/story2';
import { sampleMeta } from '../../testing/sampleWorld';
import { decodeMeta, encodeMeta } from '../../save/saveFormat';
import {
  effectiveFocus,
  focusOf,
  isDrawn,
  layerStates,
  newlyRevealed,
  newOnMapText,
  progressMapLine,
  NO_DEV,
  toggleOf,
  viewLayers,
} from './states';

// Map 1a's tests look at its six layers; Map 1b's rows are tested below.
const A: readonly MapLayer[] = MAP_LAYERS.filter((l) =>
  ['coal', 'iron', 'shaft', 'cave', 'chest', 'camp'].includes(l.key),
);
const states1a = (...args: Parameters<typeof layerStates>) =>
  layerStates(args[0], args[1], args[2] ?? NO_DEV, args[3] ?? A);

const stateOf = (states: ReturnType<typeof layerStates>, key: string) =>
  states.find((s) => s.key === key)?.state;

describe('layerStates', () => {
  it('Map 1a AC1.3 hides before the radar and reveals after it', () => {
    const before = states1a(mapContext({ done: doneBefore(8) }), {});
    expect(before.every((s) => s.state === 'hidden')).toBe(true);
    const after = states1a(mapContext({ done: doneBefore(8, true), gen: 3 }), {});
    expect(after.map((s) => s.state)).toEqual([
      'revealed',
      'revealed',
      'revealed',
      'revealed',
      'hidden',
      'hidden',
    ]);
  });

  it('Map 1a AC1.3 lets Creative reveal what the generator allows', () => {
    const states = states1a(mapContext({ mode: 'creative', gen: 2 }), {});
    expect(states.map((s) => s.state)).toEqual([
      'revealed',
      'revealed',
      'hidden',
      'hidden',
      'hidden',
      'hidden',
    ]);
    const noRecord = { ...mapContext({ mode: 'creative', gen: 4 }), record: null };
    expect(states1a(noRecord, {}).every((s) => s.state === 'revealed')).toBe(true);
  });

  it('Map 1a AC1.3 lets forced win and keeps toggles apart', () => {
    const forcedCoal: MapLayer = { ...MAP_LAYERS[0], forced: { generator: 1 } };
    const layers = [forcedCoal, ...MAP_LAYERS.slice(1)];
    const states = states1a(mapContext({ done: doneBefore(8) }), { coal: false }, NO_DEV, layers);
    expect(states[0]).toEqual({ key: 'coal', state: 'forced', on: false });
    expect(isDrawn(states[0])).toBe(true);
    expect(stateOf(states, 'iron')).toBe('hidden');
    const toggled = states1a(mapContext({ done: doneBefore(8, true) }), { iron: false });
    expect(toggled[1]).toEqual({ key: 'iron', state: 'revealed', on: false });
    expect(isDrawn(toggled[1])).toBe(false);
    expect(viewLayers(toggled, 'map', null, A).map((l) => l.key)).not.toContain('iron');
    expect(toggleOf(MAP_LAYERS[0], { coal: 'yes' as unknown as boolean })).toBe(true);
  });

  it('Map 1a AC1.3 applies the dev overrides', () => {
    const ctx = mapContext({ done: doneBefore(8), gen: 3 });
    const all = states1a(ctx, {}, { ...NO_DEV, revealAll: true });
    expect(all.every((s) => s.state === 'revealed')).toBe(true);
    const some = states1a(ctx, {}, { ...NO_DEV, layers: { iron: 'force', coal: 'hide' } });
    expect(stateOf(some, 'iron')).toBe('forced');
    expect(stateOf(some, 'coal')).toBe('hidden');
    const ringed = states1a(ctx, {}, { ...NO_DEV, ring: 2 }, [
      { ...MAP_LAYERS[0], reveal: { playerRing: 2 } },
    ]);
    expect(ringed[0].state).toBe('revealed');
    expect(effectiveFocus('iron', NO_DEV)).toBe('iron');
    expect(effectiveFocus('iron', { ...NO_DEV, focus: 'none' })).toBeNull();
    expect(effectiveFocus(null, { ...NO_DEV, focus: 'coal' })).toBe('coal');
  });

  it('Map 1a AC1.3 narrows the circle by the focus, never a forced layer', () => {
    const ctx = mapContext({ done: doneBefore(16) });
    const states = states1a(ctx, {});
    const keys = (v: 'circle' | 'map', f: string | null) =>
      viewLayers(states, v, f, A).map((l) => l.key);
    expect(keys('circle', 'iron')).toEqual(['iron', 'shaft', 'cave', 'chest', 'camp']);
    expect(keys('map', 'iron')).toEqual(['coal', 'iron', 'shaft', 'cave', 'chest', 'camp']);
    const forced = states1a(ctx, {}, { ...NO_DEV, layers: { coal: 'force' } });
    expect(viewLayers(forced, 'circle', 'iron', A).map((l) => l.key)[0]).toBe('coal');
    // A focused layer toggled off stays off.
    const off = states1a(ctx, { iron: false });
    expect(viewLayers(off, 'circle', 'iron', A).map((l) => l.key)).toEqual([
      'shaft',
      'cave',
      'chest',
      'camp',
    ]);
  });
});

describe('newlyRevealed', () => {
  it('Map 1a AC1.3 lists exactly the hidden → revealed or forced layers', () => {
    const before = states1a(mapContext({ done: doneBefore(8), gen: 4 }), {});
    const after = states1a(mapContext({ done: doneBefore(8, true), gen: 4 }), {});
    expect(newlyRevealed(before, after)).toEqual([
      'coal',
      'iron',
      'shaft',
      'cave',
      'chest',
      'camp',
    ]);
    expect(newlyRevealed(after, after)).toEqual([]);
    expect(newlyRevealed(after, before)).toEqual([]);
    const forced = states1a(
      mapContext({ done: doneBefore(8) }),
      {},
      {
        ...NO_DEV,
        layers: { cave: 'force' },
      },
    );
    expect(newlyRevealed(before, forced)).toEqual(['cave']);
    expect(newOnMapText(['shaft', 'cave'])).toBe('New on the map: Shaft, Cave');
    expect(newOnMapText([])).toBeNull();
    expect(newOnMapText(['zzz'])).toBe('New on the map: zzz');
  });
});

describe('progressMapLine', () => {
  // A test table variant: a layer revealed by task 9 and one by chapter 4.
  const layers: MapLayer[] = [
    {
      ...MAP_LAYERS[2],
      key: 'shaft',
      label: { en: 'Shaft', de: 'Schacht' },
      reveal: { taskDone: 9 },
    },
    {
      ...MAP_LAYERS[3],
      key: 'cave',
      label: { en: 'Cave', de: 'Höhle' },
      reveal: { chapterReached: 4 },
    },
    MAP_LAYERS[0],
  ];
  const at = (done: number[], patch: { ring?: number; tracked?: number } = {}) =>
    mapContext({
      done,
      ring: patch.ring,
      tracked: patch.tracked === undefined ? null : task(patch.tracked),
    });

  it('Map 1a AC1.5 adds the line for a progress outcome that reveals a layer', () => {
    const before = at(doneBefore(9));
    const after = at(doneBefore(9, true));
    const done = [{ kind: 'taskDone', task: 9, actor: 'local' }] as const;
    expect(progressMapLine(done, before, after, layers)).toBe('New on the map: Shaft');
    const chapter = [{ kind: 'chapterDone', chapter: 3 }] as const;
    expect(progressMapLine(chapter, at(doneBefore(13)), at(doneBefore(13)), layers)).toBeNull();
    expect(progressMapLine(chapter, at(doneBefore(9)), at(doneBefore(13)), layers)).toBe(
      'New on the map: Shaft, Cave',
    );
    const level: ProgressOutcome[] = [{ kind: 'levelUp', player: 'local', level: 3, recipes: [] }];
    expect(progressMapLine(level, before, after, layers)).toBe('New on the map: Shaft');
  });

  it('Map 1a AC1.5 is silent on load, on a ring change, a tracking change and the radar unlock', () => {
    const before = at(doneBefore(9));
    const after = at(doneBefore(9, true));
    expect(progressMapLine([], before, after, layers)).toBeNull();
    const xp = [{ kind: 'xp', player: 'local', amount: 5 }] as const;
    expect(progressMapLine(xp, before, after, layers)).toBeNull();
    const ringed: MapLayer[] = [{ ...MAP_LAYERS[2], reveal: { playerRing: 1 } }];
    expect(progressMapLine([], at([], { ring: 0 }), at([], { ring: 1 }), ringed)).toBeNull();
    const tracked: MapLayer[] = [{ ...MAP_LAYERS[2], reveal: { tracked: { type: 'mine' } } }];
    expect(progressMapLine([], at([]), at([], { tracked: 16 }), tracked)).toBeNull();
    const radar: ProgressOutcome[] = [
      { kind: 'taskDone', task: 8, actor: 'local' },
      { kind: 'unlocked', recipes: [], features: ['radar'] },
    ];
    expect(progressMapLine(radar, at(doneBefore(8)), at(doneBefore(8, true)))).toBeNull();
  });
});

describe('Map 1b layers of the map context', () => {
  it('Map 1b AC8.1 reveals borders and spawn with the radar, forces self always', () => {
    const before = layerStates(mapContext({ done: doneBefore(8) }), {});
    expect(stateOf(before, 'borders')).toBe('hidden');
    expect(stateOf(before, 'spawn')).toBe('hidden');
    expect(stateOf(before, 'self')).toBe('forced');
    const after = layerStates(mapContext({ done: doneBefore(8, true), gen: 1 }), {});
    expect(stateOf(after, 'borders')).toBe('revealed');
    expect(stateOf(after, 'spawn')).toBe('revealed');
    const keys = (v: 'circle' | 'map') => viewLayers(after, v, null).map((l) => l.key);
    expect(keys('map')).toEqual(['coal', 'iron', 'spawn', 'respawn', 'borders', 'self']);
    // The spawn is drawn on the map only.
    expect(keys('circle')).toEqual(['coal', 'iron', 'respawn', 'borders', 'self']);
    const off = layerStates(mapContext({ done: doneBefore(8, true) }), { borders: false });
    expect(viewLayers(off, 'map', null).map((l) => l.key)).not.toContain('borders');
  });
});

// Camp 1b AC2.9: the respawn layer is revealed with the radar, in both views, on by default.
describe('Camp 1b respawn layer', () => {
  it('is frozen as one row: priority 1, limits 1 / 1, both views, on by default', () => {
    const layer = MAP_LAYERS.find((l) => l.key === 'respawn');
    expect(layer).toMatchObject({
      label: { en: 'Your campfire' },
      source: 'respawn',
      priority: 1,
      limits: { circle: 1, map: 1 },
      views: ['circle', 'map'],
      default: true,
      reveal: { feature: 'radar' },
    });
    expect(layer?.symbol.shape).toBe('flame');
  });

  it('is hidden before the radar and revealed with it, like the spawn', () => {
    const before = layerStates(mapContext({ done: doneBefore(8) }), {});
    expect(stateOf(before, 'respawn')).toBe('hidden');
    const after = layerStates(mapContext({ done: doneBefore(8, true), gen: 1 }), {});
    expect(stateOf(after, 'respawn')).toBe('revealed');
    const off = layerStates(mapContext({ done: doneBefore(8, true) }), { respawn: false });
    expect(viewLayers(off, 'map', null).map((l) => l.key)).not.toContain('respawn');
  });
});

// Polish 5: animal camp layers follow the book's hunt tasks in every world.
describe('Polish 5 animal camp layers', () => {
  const OLD_RULE: MapRule = { all: [{ feature: 'radar' }, { chapterReached: 6 }] };
  const animals = MAP_LAYERS.filter((l) => l.focus === 'huntSpecies');
  const oldAnimals = animals.map((l) => ({ ...l, reveal: OLD_RULE }));
  const S2 = storyTables(STORY_2);
  const BUCK = `animal${SpeciesId.BRAMBLEBUCK}`;
  const HOP = `animal${SpeciesId.TUFTHOP}`;

  /** A story-2 context whose book has every task of the chapters before `chapter` done. */
  const story2At = (chapter: number | null, extra: number[] = []): MapContext => {
    const order = S2.chapters.map((c) => c.id);
    const before = chapter === null ? order : order.slice(0, order.indexOf(chapter));
    const done = S2.tasks.filter((t) => before.includes(t.chapter)).map((t) => t.id);
    const base = mapContext({ gen: 5 });
    return {
      ...base,
      tables: S2,
      progress: { done: [...done, ...extra], counts: [] },
    };
  };
  const huntOf = (species: number) => {
    const t = S2.tasks.find((x) => x.type === 'hunt' && x.target === species);
    if (!t) throw new Error(`no hunt of ${species}`);
    return t;
  };

  it('Polish 5 AC1.2 the Adventure book reveals them exactly as the old rule did', () => {
    // Every prefix of the book in order, the complete book included.
    for (let n = 0; n <= TASKS.length; n++) {
      const ctx = mapContext({ done: TASKS.slice(0, n).map((t) => t.id) });
      const now = layerStates(ctx, {}, NO_DEV, animals).map((s) => s.state);
      const old = layerStates(ctx, {}, NO_DEV, oldAnimals).map((s) => s.state);
      expect(now, `after ${n} tasks`).toEqual(old);
    }
    const creative = layerStates(mapContext({ mode: 'creative' }), {}, NO_DEV, animals);
    expect(creative.every((s) => s.state === 'revealed')).toBe(true);
  });

  it('Polish 5 AC1.3 a story book reveals a species from its hunt chapter on', () => {
    for (const species of [SpeciesId.BRAMBLEBUCK, SpeciesId.TUFTHOP]) {
      const key = `animal${species}`;
      const hunt = huntOf(species);
      const order = S2.chapters.map((c) => c.id);
      const at = order.indexOf(hunt.chapter);
      order.forEach((chapter, i) => {
        const state = stateOf(layerStates(story2At(chapter), {}), key);
        expect(state, `${key} in chapter ${chapter}`).toBe(i < at ? 'hidden' : 'revealed');
      });
      // The hunt done, its chapter still open; and the whole book complete.
      expect(stateOf(layerStates(story2At(hunt.chapter, [hunt.id]), {}), key)).toBe('revealed');
      expect(stateOf(layerStates(story2At(null), {}), key)).toBe('revealed');
      // Tracked, the hunt narrows the circle to its species' layer.
      expect(focusOf(hunt, MAP_LAYERS)).toBe(key);
      const states = layerStates({ ...story2At(hunt.chapter), tracked: hunt }, {});
      const circle = viewLayers(states, 'circle', focusOf(hunt)).map((l) => l.key);
      expect(circle).toContain(key);
      expect(circle.filter((k) => k.startsWith('animal'))).toEqual([key]);
    }
  });

  it('Polish 5 AC1.6 a stored story-2 world past the first animal hunt opens with it revealed', () => {
    const ctx = story2At(huntOf(SpeciesId.BRAMBLEBUCK).chapter);
    const meta = sampleMeta({
      mode: 'gathering',
      seed: STORY_2.seed,
      generatorVersion: 5,
      options: null,
      book: 1,
      story: { id: STORY_2.id, version: STORY_2.version, base: STORY_2.base },
      progress: ctx.progress ?? { done: [], counts: [] },
      flags: [],
    });
    const record = JSON.parse(JSON.stringify(encodeMeta(meta))) as unknown;
    const decoded = decodeMeta(record);
    expect(decoded).toEqual({ ok: true, value: meta });
    if (!decoded.ok) return;
    // No "This story was updated": the stored version is the build's (Game.loadWorld).
    expect(decoded.value.story?.version).toBe(STORY_2.version);
    expect(STORY_2.version).toBe(2);
    const loaded = { ...ctx, progress: decoded.value.progress };
    expect(stateOf(layerStates(loaded, {}), BUCK)).toBe('revealed');
    expect(stateOf(layerStates(loaded, {}), HOP)).toBe('revealed');
  });

  it('Polish 5 AC1.7 the opening hunt chapter adds the line once, a load does not', () => {
    const hunt = huntOf(SpeciesId.BRAMBLEBUCK);
    const order = S2.chapters.map((c) => c.id);
    const prev = order[order.indexOf(hunt.chapter) - 1];
    const last = S2.tasks.filter((t) => t.chapter === prev).at(-1);
    if (!last) throw new Error('empty chapter');
    const before = story2At(
      prev,
      S2.tasks.filter((t) => t.chapter === prev && t.id !== last.id).map((t) => t.id),
    );
    const after = story2At(hunt.chapter);
    const outcomes: ProgressOutcome[] = [
      { kind: 'taskDone', task: last.id, actor: 'local' },
      { kind: 'chapterDone', chapter: prev },
    ];
    expect(progressMapLine(outcomes, before, after)).toBe('New on the map: Bramblebuck camp');
    expect(progressMapLine([], before, after)).toBeNull();
    expect(progressMapLine(outcomes, after, after)).toBeNull();
  });
});
