// Kit 1a AC1.1, Polish 5 AC1.1: a true and a false case for every condition kind, the time wrap, inArea.
import { describe, expect, it } from 'vitest';
import { Item } from '../items/items';
import { Block } from '../world/blocks';
import { blockLookup } from './blockLookup';
import { TASKS } from '../progress/tables';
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
    filled: [],
    start: [0, 0, 0],
    errors: [],
  },
);

/** Story 3 H3: three cells of a hut have a roof; a chest stands at home. */
const places = {
  coveredCells: (marker: string) => (marker === 'hut.floor' ? 3 : 0),
  blockIn: (area: string, block: number) => area === 'home' && block === Block.CHEST,
  foodIn: (area: string) => (area === 'home' ? 6 : 0),
};

const box: AreaLookup = {
  has: (id) => id === 'a',
  contains: (id, x, y, z) => id === 'a' && x >= 0 && x <= 2 && y >= 70 && y <= 71 && z === 0,
};

/** Plates of a world in which just this lever is being pulled. */
const pullOf = (marker: string) => ({
  pressed: () => false,
  pulled: (m: string) => m === marker,
});

describe('evalCondition', () => {
  it('Kit 1a AC1.1 every member has a true and a false case', () => {
    const fresh = mapContext({});
    const after8 = mapContext({ done: doneBefore(8, true) });
    const lit = { ...fresh, light: { brightest: () => 4 } };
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
      // Trial 1b: a beaten camp is its flag.
      [{ campBeaten: 'pit' }, true, mapContext({ flags: new Set(['camp.pit.beaten']) })],
      [{ campBeaten: 'pit' }, false, mapContext({ flags: new Set(['camp.pit']) })],
      // Story 3 H5: only while the runner says so.
      [{ pulled: 'yard.asking' }, true, { ...fresh, plates: pullOf('yard.asking') }],
      [{ pulled: 'yard.asking' }, false, { ...fresh, plates: pullOf('yard.other') }],
      [{ pulled: 'yard.asking' }, false, fresh],
      [{ covered: 'hut.floor', atLeast: 3, up: 8 }, true, mapContext({ places })],
      [{ covered: 'hut.floor', atLeast: 4, up: 8 }, false, mapContext({ places })],
      [{ covered: 'hut.floor', atLeast: 1, up: 8 }, false, mapContext({})],
      [{ blockIn: 'home', block: Block.CHEST }, true, mapContext({ places })],
      [{ blockIn: 'home', block: Block.FURNACE }, false, mapContext({ places })],
      [{ foodIn: 'home', atLeast: 6 }, true, mapContext({ places })],
      [{ foodIn: 'home', atLeast: 7 }, false, mapContext({ places })],
      // Story 3 A2: the light of a marker, and whether anybody at all is in an area.
      [{ lightAt: 'door', atMost: 4 }, true, lit],
      [{ lightAt: 'door', atMost: 3 }, false, lit],
      [{ lightAt: 'door', atLeast: 4 }, true, lit],
      [{ lightAt: 'door', atLeast: 5 }, false, lit],
      [{ lightAt: 'door', atMost: 4 }, false, fresh],
      [{ anyIn: 'a' }, true, { ...fresh, crowd: { anyIn: (area) => area === 'a' } }],
      [{ anyIn: 'b' }, false, { ...fresh, crowd: { anyIn: (area) => area === 'a' } }],
      [{ anyIn: 'a' }, false, fresh],
      [{ time: [0.2, 0.3] }, true, { ...fresh, time: 0.25 }],
      [{ time: [0.2, 0.3] }, false, { ...fresh, time: 0.3 }],
      [{ time: [0.6, 0.1] }, true, { ...fresh, time: 0.75 }],
      [{ time: [0.6, 0.1] }, true, { ...fresh, time: 0.05 }],
      [{ time: [0.6, 0.1] }, false, { ...fresh, time: 0.25 }],
      [{ inArea: 'a' }, true, { ...fresh, areas: box, feet: { x: 1.5, y: 70.2, z: 0.9 } }],
      [{ inArea: 'a' }, false, { ...fresh, areas: box, feet: { x: 3.1, y: 70, z: 0.5 } }],
      [{ inArea: 'b' }, false, { ...fresh, areas: box, feet: { x: 1, y: 70, z: 0 } }],
      [{ huntReached: 1 }, true, mapContext({ done: TASKS.map((t) => t.id) })],
      [{ huntReached: 1 }, false, fresh],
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

  it('Polish 5 AC1.1 huntReached holds from its hunt chapter on', () => {
    // The Adventure book: Tufthop (1) and Bramblebuck (2) hunts are in chapter 6.
    const hunt = TASKS.find((t) => t.type === 'hunt' && t.target === 1);
    if (!hunt) throw new Error('no Tufthop hunt');
    const firstOf6 = TASKS.find((t) => t.chapter === hunt.chapter);
    if (!firstOf6) throw new Error('no chapter');
    const before = mapContext({ done: doneBefore(firstOf6.id) }); // chapter 6 open
    const earlier = mapContext({ done: doneBefore(firstOf6.id).slice(0, -1) });
    const past = mapContext({ done: doneBefore(hunt.id, true) });
    const chapterOn = TASKS.find((t) => t.chapter > hunt.chapter);
    if (!chapterOn) throw new Error('no later chapter');
    const later = mapContext({ done: doneBefore(chapterOn.id) });
    const all = mapContext({ done: TASKS.map((t) => t.id) });
    expect(evalCondition({ huntReached: 1 }, before)).toBe(true);
    expect(evalCondition({ huntReached: 1 }, past)).toBe(true);
    expect(evalCondition({ huntReached: 1 }, later)).toBe(true);
    expect(evalCondition({ huntReached: 1 }, all)).toBe(true);
    expect(evalCondition({ huntReached: 1 }, earlier)).toBe(false);
    // A species without a hunt task never holds, not even with the book complete.
    expect(evalCondition({ huntReached: 99 }, all)).toBe(false);
    // complete: the tables have such a task; no book: false.
    const creative = mapContext({ mode: 'creative' });
    expect(evalCondition({ huntReached: 1 }, creative, true)).toBe(true);
    expect(evalCondition({ huntReached: 99 }, creative, true)).toBe(false);
    expect(evalCondition({ huntReached: 1 }, creative)).toBe(false);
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
    expect(flagsRead({ not: { campBeaten: 'pit' } })).toEqual(['camp.pit.beaten']);
  });
});
