// Map 1a AC1.1: every reveal rule kind, true and false, nesting, and the room for flags.
import { describe, expect, it } from 'vitest';
import { Item } from '../../items/items';
import { doneBefore, mapContext, task } from '../../testing/mapContext';
import { MAP_LAYERS } from './catalogue';
import { eachRule, evalRule, passesFilter, type MapRule } from './rules';

describe('evalRule', () => {
  it('Map 1a AC1.1 evaluates every rule kind', () => {
    const fresh = mapContext({});
    const after8 = mapContext({ done: doneBefore(8, true) });
    expect(evalRule({ always: true }, fresh)).toBe(true);
    expect(evalRule({ feature: 'radar' }, fresh)).toBe(false);
    expect(evalRule({ feature: 'radar' }, after8)).toBe(true);
    expect(evalRule({ taskDone: 8 }, after8)).toBe(true);
    expect(evalRule({ taskDone: 9 }, after8)).toBe(false);
    expect(evalRule({ chapterReached: 3 }, after8)).toBe(true);
    expect(evalRule({ chapterReached: 4 }, after8)).toBe(false);
    expect(evalRule({ chapterReached: 1 }, fresh)).toBe(true);
    expect(evalRule({ chapterReached: 99 }, fresh)).toBe(false);
    const complete = mapContext({ done: doneBefore(30, true) });
    expect(evalRule({ chapterReached: 8 }, complete)).toBe(true);
    const tracked = mapContext({ tracked: task(16) });
    expect(evalRule({ tracked: { type: 'mine' } }, tracked)).toBe(true);
    expect(evalRule({ tracked: { type: 'mine', target: task(16).target } }, tracked)).toBe(true);
    expect(evalRule({ tracked: { type: 'mine', target: -5 } }, tracked)).toBe(false);
    expect(evalRule({ tracked: { type: 'hunt' } }, tracked)).toBe(false);
    expect(evalRule({ tracked: { type: 'mine' } }, fresh)).toBe(false);
    expect(evalRule({ playerRing: 1 }, mapContext({ ring: 1 }))).toBe(true);
    expect(evalRule({ playerRing: 2 }, mapContext({ ring: 1 }))).toBe(false);
    expect(evalRule({ generator: 3 }, mapContext({ gen: 3 }))).toBe(true);
    expect(evalRule({ generator: 4 }, mapContext({ gen: 3 }))).toBe(false);
    expect(evalRule({ mode: 'creative' }, mapContext({ mode: 'creative' }))).toBe(true);
    expect(evalRule({ mode: 'creative' }, fresh)).toBe(false);
    expect(evalRule({ level: 2 }, mapContext({ xp: 50 }))).toBe(true);
    expect(evalRule({ level: 2 }, mapContext({ xp: 49 }))).toBe(false);
    expect(evalRule({ hasItem: Item.COAL }, mapContext({ items: [Item.COAL] }))).toBe(true);
    expect(evalRule({ hasItem: Item.COAL }, fresh)).toBe(false);
    expect(evalRule({ inRoom: true }, mapContext({ inRoom: true }))).toBe(true);
    expect(evalRule({ inRoom: true }, fresh)).toBe(false);
    // Map 1b: a found task target.
    const target = { x: 1, y: 2, z: 3 };
    expect(evalRule({ hasTarget: true }, { ...fresh, target })).toBe(true);
    expect(evalRule({ hasTarget: true }, { ...fresh, target: null })).toBe(false);
    expect(evalRule({ hasTarget: true }, fresh)).toBe(false);
    // Creative has no book: book rules are false here; `layerStates` treats it as complete.
    expect(evalRule({ feature: 'radar' }, mapContext({ mode: 'creative' }))).toBe(false);
    expect(evalRule({ taskDone: 1 }, mapContext({ mode: 'creative' }))).toBe(false);
    expect(evalRule({ chapterReached: 1 }, mapContext({ mode: 'creative' }))).toBe(false);
  });

  it('Map 1a AC1.1 nests all, any and not', () => {
    const ctx = mapContext({ gen: 3, ring: 1 });
    const rule: MapRule = {
      all: [{ any: [{ generator: 4 }, { playerRing: 1 }] }, { not: { inRoom: true } }],
    };
    expect(evalRule(rule, ctx)).toBe(true);
    expect(evalRule({ not: rule }, ctx)).toBe(false);
    expect(evalRule(rule, mapContext({ gen: 3, ring: 0 }))).toBe(false);
    expect(evalRule({ all: [] }, ctx)).toBe(true);
    expect(evalRule({ any: [] }, ctx)).toBe(false);
    const seen: MapRule[] = [];
    eachRule(rule, (r) => seen.push(r));
    expect(seen).toHaveLength(6);
  });

  it('Map 1a AC1.1 a context with flags changes no shipped result', () => {
    const variants = [
      mapContext({}),
      mapContext({ done: doneBefore(8, true) }),
      mapContext({ done: doneBefore(22), gen: 3, ring: 2 }),
      mapContext({ mode: 'creative', gen: 1 }),
    ];
    for (const ctx of variants) {
      const flagged = { ...ctx, flags: new Set(['story.anything', 'x']) };
      for (const layer of MAP_LAYERS) {
        expect(evalRule(layer.reveal, flagged)).toBe(evalRule(layer.reveal, ctx));
      }
    }
  });

  it('filters elements by ring', () => {
    expect(passesFilter(undefined, 5)).toBe(true);
    expect(passesFilter({ elementRing: 1 }, 1)).toBe(true);
    expect(passesFilter({ elementRing: 1 }, 2)).toBe(false);
  });
});
