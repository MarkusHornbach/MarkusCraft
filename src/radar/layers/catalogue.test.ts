// Map 1a AC1.2 (the catalogue check) and AC1.4 (equivalence with B1–9E1's kinds and focus).
import { describe, expect, it } from 'vitest';
import { Item } from '../../items/items';
import { PROGRESS_TABLES } from '../../progress/tables';
import { doneBefore, mapContext, task } from '../../testing/mapContext';
import {
  checkLayers,
  layerByKey,
  MAP_LAYERS,
  ORE_LAYERS,
  oreKindOf,
  PLACE_LAYERS,
  rangeOf,
  type MapLayer,
} from './catalogue';
import { focusOf, layerStates, shownLayers, viewLayers } from './states';

describe('checkLayers', () => {
  it('Map 1a AC1.2 accepts the shipped catalogue', () => {
    expect(checkLayers(MAP_LAYERS)).toEqual([]);
  });

  it('Map 1a AC1.2 names each broken variant', () => {
    const coal = MAP_LAYERS[0];
    const with_ = (patch: Partial<MapLayer>): MapLayer[] => [{ ...coal, ...patch }];
    expect(checkLayers([coal, coal])).toEqual(['duplicate layer key "coal"']);
    expect(checkLayers(with_({ key: 'gold' }))).toEqual(['unknown layer key "gold"']);
    expect(checkLayers(with_({ reveal: { taskDone: 999 } }))).toEqual([
      'layer "coal": unknown task 999',
    ]);
    expect(checkLayers(with_({ reveal: { all: [{ chapterReached: 42 }] } }))).toEqual([
      'layer "coal": unknown chapter 42',
    ]);
    // Polish 5 AC1.4: a hunt leaf naming an unknown species.
    expect(checkLayers(with_({ reveal: { any: [{ huntReached: 99 }] } }))).toEqual([
      'layer "coal": unknown species 99',
    ]);
    expect(checkLayers(with_({ reveal: { huntReached: 2 } }))).toEqual([]);
    expect(checkLayers(with_({ forced: { not: { hasItem: 9999 } } }))).toEqual([
      'layer "coal": unknown item 9999',
    ]);
    expect(
      checkLayers(with_({ reveal: { feature: 'telescope' as 'radar' } }), PROGRESS_TABLES),
    ).toEqual(['layer "coal": unknown feature "telescope"']);
    expect(checkLayers(with_({ views: [] }))).toEqual(['layer "coal" has no view']);
    expect(checkLayers(with_({ reveal: { hasItem: Item.COAL } }))).toEqual([]);
    // Story 1a: the map has no block reader.
    expect(checkLayers(with_({ reveal: { blockAt: [0, 0, 0], block: 1 } }))).toEqual([
      'layer "coal": blockAt is not for map rules',
    ]);
    // Story 3 A2: nor the light, nor the others.
    expect(checkLayers(with_({ reveal: { lightAt: 'door', atMost: 0 } }))).toEqual([
      'layer "coal": lightAt is not for map rules',
    ]);
    expect(checkLayers(with_({ reveal: { anyIn: 'hall' } }))).toEqual([
      'layer "coal": anyIn is not for map rules',
    ]);
  });

  it('gives layers, ore kinds and ranges', () => {
    expect(ORE_LAYERS.map((l) => l.key)).toEqual(['coal', 'iron']);
    expect(PLACE_LAYERS.map((l) => l.key)).toEqual(['shaft', 'cave', 'chest', 'camp']);
    expect(layerByKey('iron')?.label.en).toBe('Iron');
    expect(layerByKey('gold')).toBeUndefined();
    expect(oreKindOf(ORE_LAYERS[1]).block).toBe(ORE_LAYERS[1].block);
    expect(() => oreKindOf(PLACE_LAYERS[0])).toThrow();
    expect(rangeOf(ORE_LAYERS[0], 192)).toBe(96);
    expect(rangeOf(ORE_LAYERS[0], 48)).toBe(48);
    expect(rangeOf(PLACE_LAYERS[0], 192)).toBe(192);
  });
});

/**
 * The frozen expectation of AC1.4, written from the old `mapKinds`, `circleKinds` and
 * `radarFocus` (`src/radar/focus.ts` until Map 1a) before they were removed: per generator
 * the map's kinds once the radar is open (none while it is locked), and the circle's with
 * and without a tracked task 16 (the focus narrows the ores to iron).
 */
const MAP_1A_KEYS = ['coal', 'iron', 'shaft', 'cave', 'chest', 'camp'];
const OLD_MAP: Record<number, string[]> = {
  1: ['coal', 'iron'],
  2: ['coal', 'iron'],
  3: ['coal', 'iron', 'shaft', 'cave'],
  4: ['coal', 'iron', 'shaft', 'cave', 'chest', 'camp'],
};
const OLD_CIRCLE_IRON: Record<number, string[]> = {
  1: ['iron'],
  2: ['iron'],
  3: ['iron', 'shaft', 'cave'],
  4: ['iron', 'shaft', 'cave', 'chest', 'camp'],
};

describe('equivalence with the old kinds', () => {
  it('Map 1a AC1.4 gives the same keys in the same order', () => {
    for (const gen of [1, 2, 3, 4]) {
      for (const variant of ['before8', 'after8', 'creative'] as const) {
        for (const tracked of [null, task(16)]) {
          const ctx = mapContext({
            gen,
            mode: variant === 'creative' ? 'creative' : 'gathering',
            done: variant === 'after8' ? doneBefore(16) : doneBefore(8),
            // Creative has no tracked task (no book).
            tracked: variant === 'creative' ? null : tracked,
          });
          const states = layerStates(ctx, {});
          const focus = focusOf(ctx.tracked);
          const open = variant !== 'before8';
          const map = open ? OLD_MAP[gen] : [];
          const circle = !open ? [] : focus === 'iron' ? OLD_CIRCLE_IRON[gen] : OLD_MAP[gen];
          // Map 1b's layers (spawn, borders, self, …) came later: the old kinds are the 1a keys.
          const keys = (ls: readonly MapLayer[]) =>
            ls.map((l) => l.key).filter((k) => MAP_1A_KEYS.includes(k));
          expect(keys(shownLayers(states)), `${gen} ${variant}`).toEqual(map);
          expect(keys(viewLayers(states, 'map', focus))).toEqual(map);
          expect(keys(viewLayers(states, 'circle', focus)), `${gen} ${variant} circle`).toEqual(
            circle,
          );
        }
      }
    }
  });

  it('Map 1a AC1.4 focuses like the old radarFocus', () => {
    expect(focusOf(task(12))).toBe('coal');
    expect(focusOf(task(16))).toBe('iron');
    for (const id of [1, 6, 11, 8]) expect(focusOf(task(id))).toBeNull();
    expect(focusOf(null)).toBeNull();
  });
});
