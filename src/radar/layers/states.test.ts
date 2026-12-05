// Map 1a AC1.3: layer states (hidden, revealed, forced; Creative; dev) and the notice diff.
import { describe, expect, it } from 'vitest';
import type { ProgressOutcome } from '../../progress/progress';
import { doneBefore, mapContext, task } from '../../testing/mapContext';
import { MAP_LAYERS, type MapLayer } from './catalogue';
import {
  effectiveFocus,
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
    { ...MAP_LAYERS[2], key: 'shaft', label: 'Shaft', reveal: { taskDone: 9 } },
    { ...MAP_LAYERS[3], key: 'cave', label: 'Cave', reveal: { chapterReached: 4 } },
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
    expect(keys('map')).toEqual(['coal', 'iron', 'spawn', 'borders', 'self']);
    // The spawn is drawn on the map only.
    expect(keys('circle')).toEqual(['coal', 'iron', 'borders', 'self']);
    const off = layerStates(mapContext({ done: doneBefore(8, true) }), { borders: false });
    expect(viewLayers(off, 'map', null).map((l) => l.key)).not.toContain('borders');
  });
});
