// Kit 1a AC1.1: a true and a false case for every condition kind, the time wrap, inArea.
import { describe, expect, it } from 'vitest';
import { Item } from '../items/items';
import { Block } from '../world/blocks';
import { blockLookup } from './blockLookup';
import { doneBefore, mapContext, task } from '../testing/mapContext';
import {
  type AreaLookup,
  type Condition,
  eachCondition,
  evalCondition,
  flagsRead,
  inTimeRange,
} from './conditions';

/** Story 1a: one log at (1, 2, 3), the marker `post.a` on it, chunk x 2 not loaded. */
const blocks = blockLookup(
  {
    getBlock: (x, y, z) => (x === 1 && y === 2 && z === 3 ? Block.LOG : Block.AIR),
    hasChunk: (cx) => cx < 2,
  },
  {
    placed: [],
    markers: new Map([['post.a', { from: [1, 2, 3], to: [1, 2, 3], closed: false }]]),
    areas: [],
    start: [0, 0, 0],
    errors: [],
  },
);

const box: AreaLookup = {
  has: (id) => id === 'a',
  contains: (id, x, y, z) => id === 'a' && x >= 0 && x <= 2 && y >= 70 && y <= 71 && z === 0,
};

describe('evalCondition', () => {
  it('Kit 1a AC1.1 every member has a true and a false case', () => {
    const fresh = mapContext({});
    const after8 = mapContext({ done: doneBefore(8, true) });
    const cases: [Condition, boolean, ReturnType<typeof mapContext>][] = [
      [{ always: true }, true, fresh],
      [{ feature: 'radar' }, true, after8],
      [{ feature: 'radar' }, false, fresh],
      [{ taskDone: 8 }, true, after8],
      [{ taskDone: 9 }, false, after8],
      [{ chapterReached: 3 }, true, after8],
      [{ chapterReached: 4 }, false, after8],
      [{ tracked: { type: 'mine' } }, true, mapContext({ tracked: task(16) })],
      [{ tracked: { type: 'hunt' } }, false, mapContext({ tracked: task(16) })],
      [{ playerRing: 1 }, true, mapContext({ ring: 1 })],
      [{ playerRing: 2 }, false, mapContext({ ring: 1 })],
      [{ generator: 3 }, true, mapContext({ gen: 3 })],
      [{ generator: 4 }, false, mapContext({ gen: 3 })],
      [{ mode: 'creative' }, true, mapContext({ mode: 'creative' })],
      [{ mode: 'creative' }, false, fresh],
      [{ level: 2 }, true, mapContext({ xp: 50 })],
      [{ level: 2 }, false, mapContext({ xp: 49 })],
      [{ hasItem: Item.COAL }, true, mapContext({ items: [Item.COAL] })],
      [{ hasItem: Item.COAL }, false, fresh],
      [{ inRoom: true }, true, mapContext({ inRoom: true })],
      [{ inRoom: true }, false, fresh],
      [{ hasTarget: true }, true, { ...fresh, target: { x: 1, y: 2, z: 3 } }],
      [{ hasTarget: true }, false, fresh],
      [{ flag: 'gate.open' }, true, mapContext({ flags: new Set(['gate.open']) })],
      [{ flag: 'gate.open' }, false, mapContext({ flags: new Set(['gate']) })],
      [{ time: [0.2, 0.3] }, true, { ...fresh, time: 0.25 }],
      [{ time: [0.2, 0.3] }, false, { ...fresh, time: 0.3 }],
      [{ time: [0.6, 0.1] }, true, { ...fresh, time: 0.75 }],
      [{ time: [0.6, 0.1] }, true, { ...fresh, time: 0.05 }],
      [{ time: [0.6, 0.1] }, false, { ...fresh, time: 0.25 }],
      [{ inArea: 'a' }, true, { ...fresh, areas: box, feet: { x: 1.5, y: 70.2, z: 0.9 } }],
      [{ inArea: 'a' }, false, { ...fresh, areas: box, feet: { x: 3.1, y: 70, z: 0.5 } }],
      [{ inArea: 'b' }, false, { ...fresh, areas: box, feet: { x: 1, y: 70, z: 0 } }],
      [{ storyWorld: true }, true, mapContext({ gen: 5 })],
      [{ storyWorld: true }, false, mapContext({ gen: 4 })],
      // Story 1a: blockAt by cell and by marker; an unloaded chunk and the map never hold.
      [{ blockAt: [1, 2, 3], block: Block.LOG }, true, { ...fresh, blocks }],
      [{ blockAt: [1, 2, 3], block: Block.STONE }, false, { ...fresh, blocks }],
      [{ blockAt: 'post.a', block: Block.LOG }, true, { ...fresh, blocks }],
      [{ blockAt: 'post.b', block: Block.LOG }, false, { ...fresh, blocks }],
      [{ blockAt: [40, 2, 3], block: Block.AIR }, false, { ...fresh, blocks }],
      [{ blockAt: [1, 2, 3], block: Block.LOG }, false, fresh],
      [{ all: [{ always: true }, { inRoom: true }] }, false, fresh],
      [{ any: [{ inRoom: true }, { always: true }] }, true, fresh],
      [{ not: { inRoom: true } }, true, fresh],
      [{ not: { always: true } }, false, fresh],
    ];
    for (const [rule, expected, ctx] of cases) {
      expect(evalCondition(rule, ctx), JSON.stringify(rule)).toBe(expected);
    }
  });

  it('Kit 1a AC1.1 complete never applies to flag, time or inArea', () => {
    const ctx = mapContext({ mode: 'creative' });
    expect(evalCondition({ flag: 'x' }, ctx, true)).toBe(false);
    expect(evalCondition({ time: [0.5, 0.6] }, ctx, true)).toBe(false);
    expect(evalCondition({ inArea: 'a' }, ctx, true)).toBe(false);
    expect(evalCondition({ taskDone: 1 }, ctx, true)).toBe(true);
  });

  it('Kit 1a AC1.1 time ranges include from and exclude to', () => {
    expect(inTimeRange(0.2, 0.2, 0.3)).toBe(true);
    expect(inTimeRange(0.3, 0.2, 0.3)).toBe(false);
    expect(inTimeRange(0, 0.9, 0.1)).toBe(true);
    expect(inTimeRange(0.9, 0.9, 0.1)).toBe(true);
    expect(inTimeRange(0.1, 0.9, 0.1)).toBe(false);
  });

  it('Kit 1a AC1.1 eachCondition and flagsRead walk the nesting', () => {
    const rule: Condition = {
      all: [{ flag: 'a' }, { any: [{ not: { flag: 'b' } }, { inArea: 'x' }] }],
    };
    const seen: Condition[] = [];
    eachCondition(rule, (r) => seen.push(r));
    expect(seen).toHaveLength(6);
    expect(flagsRead(rule)).toEqual(['a', 'b']);
  });
});
