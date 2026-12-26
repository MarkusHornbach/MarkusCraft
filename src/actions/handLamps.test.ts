// Story 3 H5: a keepsake is never destroyed (a table over all actions); the keepers' lamp comes off by hand.
import { describe, expect, it } from 'vitest';
import { countItems } from '../items/inventory';
import { Item } from '../items/items';
import { EMPTY_PROGRESS } from '../progress/progress';
import type { Story } from '../story/story';
import { STORY_3_TRIAL } from '../story/story3/trial';
import { KIT_TOOLS } from '../story/testStories';
import { type Cell, toolCell, toolsRig } from '../testing/toolsSite';
import { worksMarker, worksWorld } from '../testing/worksSite';
import { Block } from '../world/blocks';
import { isEditedCell } from '../world/leafDecay';
import type { World } from '../world/World';
import type { Action, ActionKind } from './actions';
import { applyAction } from './apply';
import { createPlayerRecord } from './playerRecord';
import { StoryRunner, sessionStoryOf } from './storyRunner';

const LAMP = Block.KEEPERS_LAMP_LIT;
const KEY = { item: Item.TOR_KEY, count: 1 };
const STORE = toolCell('store');
const OWN = toolCell('own');
const CUP = toolCell('cup');
const xyz = ([x, y, z]: Cell) => ({ x, y, z });

/** Keys in the bag and in the two chests. */
function keys(r: ReturnType<typeof toolsRig>): { bag: number; chests: number } {
  const chests = [STORE, OWN].map((c) => r.world.getState(...c)?.slots ?? []);
  return {
    bag: countItems(r.session.record.slots, Item.TOR_KEY),
    chests: chests.reduce((n, slots) => n + countItems(slots, Item.TOR_KEY), 0),
  };
}

describe('a keepsake stays (H5 AC5.2)', () => {
  // Every action kind once, aimed at the key in slot 0; a new kind has to be named here.
  const ACTIONS: Record<ActionKind, Action> = {
    selectSlot: { kind: 'selectSlot', slot: 1 },
    break: { kind: 'break', ...xyz(CUP) },
    startBreak: { kind: 'startBreak', ...xyz(CUP) },
    place: { kind: 'place', ...xyz(CUP), slot: 0 },
    moveStack: { kind: 'moveStack', from: 0, to: 5 },
    moveSome: { kind: 'moveSome', from: 0, to: 5, item: KEY.item, count: 1 },
    discard: { kind: 'discard', slot: 0 },
    discardSome: { kind: 'discardSome', slot: 0, item: KEY.item, count: 1 },
    setBarSlot: { kind: 'setBarSlot', slot: 0, item: Block.STONE },
    craft: { kind: 'craft', recipe: 1 },
    track: { kind: 'track', task: 1000 },
    hurt: { kind: 'hurt', cause: 'fall', blocks: 12 },
    hit: { kind: 'hit', creature: 1 } as Action,
    eat: { kind: 'eat', slot: 0, item: KEY.item } as Action,
    read: { kind: 'read', ...xyz(CUP) },
    hint: { kind: 'hint', task: 1000 },
    rest: { kind: 'rest', ...xyz(CUP) },
    use: { kind: 'use', ...xyz(CUP) },
    travel: { kind: 'travel', ...xyz(CUP), to: 'far' },
    pull: { kind: 'pull', ...xyz(toolCell('lever')) },
    openChest: { kind: 'openChest', ...xyz(OWN) },
    closeChest: { kind: 'closeChest' },
    takeAll: { kind: 'takeAll', ...xyz(OWN) },
    chestMove: {
      kind: 'chestMove',
      ...xyz(OWN),
      from: 0,
      fromChest: false,
      to: 0,
      toChest: true,
      item: KEY.item,
    },
    chestMoveSome: {
      kind: 'chestMoveSome',
      ...xyz(OWN),
      from: 0,
      fromChest: false,
      to: 0,
      toChest: true,
      item: KEY.item,
      count: 1,
    },
    quickMove: { kind: 'quickMove', ...xyz(OWN), slot: 0, fromChest: false, item: KEY.item },
  };
  const INTO_CHEST: readonly string[] = ['chestMove', 'chestMoveSome', 'quickMove'];

  it.each(Object.values(ACTIONS))('$kind', (action) => {
    const r = toolsRig({ items: [KEY, { item: Block.LOG, count: 2 }] });
    const before = keys(r);
    expect(before).toEqual({ bag: 1, chests: 1 });
    const answer = r.submit(action);
    const into = INTO_CHEST.includes(action.kind);
    expect(keys(r)).toEqual(into ? { bag: 0, chests: 2 } : before);
    if (into) expect(answer).toBe('ok');
    if (action.kind === 'discard' || action.kind === 'discardSome') {
      expect(answer).toBe('keepsake');
      // Anything else still goes.
      expect(r.submit({ kind: 'discard', slot: 1 })).toBe('ok');
    }
  });

  it('a placeable one may be set down and taken again, but not fed away', () => {
    const story: Story = { ...KIT_TOOLS, keepsakes: [{ item: LAMP, chest: 'store' }] };
    const r = toolsRig({ story, items: [{ item: LAMP, count: 1 }] });
    expect(put(r, CUP)).toBe('ok');
    expect(r.at(CUP)).toBe(LAMP);
    expect(take(r, CUP)).toBe('ok');
    expect(countItems(r.session.record.slots, LAMP)).toBe(1);
    const ctx = {
      world: r.world,
      mode: 'gathering' as const,
      record: { ...r.session.record, health: 20 },
      pose: r.pose,
      players: [r.pose],
      progress: EMPTY_PROGRESS,
      protectedAt: () => true,
      feeds: () => true,
    };
    const feed = { kind: 'place', ...xyz(CUP), slot: 0 } as const;
    expect(applyAction(ctx, feed, 0)).toMatchObject({ ok: true, fed: xyz(CUP) });
    expect(applyAction({ ...ctx, keepsake: (i) => i === LAMP }, feed, 0)).toEqual({
      ok: false,
      reason: 'keepsake',
    });
  });

  it('a chest broken with it inside gives it to the bag', () => {
    const r = toolsRig({ items: [{ item: Block.CHEST, count: 1 }, KEY] });
    // Outside the closed yard, on the ground.
    const [x, , z] = toolCell('fixed');
    r.pose.x = x + 10.5;
    r.pose.z = z + 0.5;
    let gy = 100;
    while (r.at([x + 12, gy - 1, z]) === Block.AIR) gy--;
    r.pose.y = gy;
    const cell: Cell = [x + 12, gy, z];
    expect(put(r, cell)).toBe('ok');
    const into = { kind: 'quickMove', ...xyz(cell), slot: 1, fromChest: false } as const;
    expect(r.submit({ ...into, item: KEY.item })).toBe('ok');
    expect(keys(r).bag).toBe(0);
    expect(r.submit({ kind: 'startBreak', ...xyz(cell) })).toBe('ok');
    r.clock.ms += 60_000;
    expect(r.submit({ kind: 'break', ...xyz(cell) })).toBe('ok');
    expect(keys(r).bag).toBe(1);
  });

  it('nobody survives by carrying one: a death is no refusal, and the key stays', () => {
    const rules = { death: STORY_3_TRIAL.rules?.death };
    const story = { ...KIT_TOOLS, rules } as Story;
    const r = toolsRig({ story, items: [KEY, { item: Item.COOKED_MEAT, count: 2 }] });
    expect(r.submit({ kind: 'hurt', cause: 'fall', blocks: 60 })).toBe('ok');
    expect(keys(r).bag).toBe(1);
    expect(countItems(r.session.record.slots, Item.COOKED_MEAT)).toBeLessThan(2);
  });

  it('an ordinary thing of a story without keepsakes is thrown away as before', () => {
    const { keepsakes: _, ...plain } = KIT_TOOLS;
    const world = toolsRig().world;
    const r = toolsRig({ world, story: plain as Story, items: [KEY] });
    expect(r.submit({ kind: 'discard', slot: 0 })).toBe('ok');
    expect(r.session.record.slots[0]).toBeNull();
  });

  it('also no recipe and no meal takes one', () => {
    // A story might make any item its own: then it is neither burnt up nor eaten.
    const record = { ...createPlayerRecord('gathering'), health: 4 };
    const slots = record.slots.slice();
    slots[0] = { item: Block.LOG, count: 1 };
    slots[1] = { item: Item.COOKED_MEAT, count: 1 };
    const r = toolsRig();
    const ctx = {
      world: r.world,
      mode: 'gathering' as const,
      record: { ...record, slots },
      pose: r.pose,
      players: [r.pose],
      progress: EMPTY_PROGRESS,
    };
    const mine = { ...ctx, keepsake: () => true };
    const eat = { kind: 'eat', slot: 1, item: Item.COOKED_MEAT } as Action;
    const planks = { kind: 'craft', recipe: 1 } as const;
    for (const action of [planks, eat]) {
      expect(applyAction(ctx, action, 0), action.kind).toMatchObject({ ok: true });
      expect(applyAction(mine, action, 0)).toEqual({ ok: false, reason: 'keepsake' });
    }
  });
});

/** Takes the block of a cell by hand, as the game does in one step. */
function take(r: ReturnType<typeof toolsRig>, cell: Cell): string {
  const started = r.submit({ kind: 'startBreak', ...xyz(cell) });
  return started === 'ok' ? r.submit({ kind: 'break', ...xyz(cell) }) : started;
}
const put = (r: ReturnType<typeof toolsRig>, cell: Cell, slot = 0): string =>
  r.submit({ kind: 'place', ...xyz(cell), slot });

describe('hand lamps (H5 AC5.3)', () => {
  const lamps = (r: ReturnType<typeof toolsRig>): number =>
    countItems(r.session.record.slots, LAMP);

  it('the loose lamp of the story comes off at once, a hundred times and none is lost', () => {
    const r = toolsRig();
    const loose = toolCell('loose');
    expect(r.at(loose)).toBe(LAMP);
    expect(take(r, loose)).toBe('ok');
    expect(r.at(loose)).toBe(Block.AIR);
    for (let i = 0; i < 100; i++) {
      const cell = i % 2 ? loose : CUP;
      expect(put(r, cell)).toBe('ok');
      expect(lamps(r)).toBe(0);
      expect(take(r, cell)).toBe('ok');
      expect(lamps(r)).toBe(1);
    }
    expect(r.world.verifyLight()).toBe(0);
  });

  it('a lamp set in a wall stays, and one in open land comes off again', () => {
    const r = toolsRig({ items: [{ item: LAMP, count: 1 }] });
    const [x, y, z] = toolCell('fixed');
    r.pose.x = x + 2.5;
    r.pose.z = z + 0.5;
    expect(take(r, [x, y, z])).toBe('protected');
    // Out of the yard's area, on the ground.
    r.pose.x = x + 10.5;
    let gy = 100;
    while (r.at([x + 12, gy - 1, z]) === Block.AIR) gy--;
    r.pose.y = gy;
    expect(put(r, [x + 12, gy, z])).toBe('ok');
    expect(take(r, [x + 12, gy, z])).toBe('ok');
    expect(lamps(r)).toBe(1);
  });

  it('a full bag leaves the lamp where it is', () => {
    const items = Array.from({ length: 36 }, () => ({ item: Block.DIRT, count: 99 }));
    const r = toolsRig({ items });
    expect(take(r, toolCell('loose'))).toBe('full');
    expect(r.at(toolCell('loose'))).toBe(LAMP);
  });

  it('without the field no lamp comes off; a stone the story lit never does', () => {
    const { handLamps: _, ...plain } = KIT_TOOLS;
    const world = toolsRig().world;
    expect(take(toolsRig({ world, story: plain as Story }), toolCell('loose'))).not.toBe('ok');
    const lit: Story = {
      ...KIT_TOOLS,
      appearing: [{ id: 'cup', at: 'yard.cup', block: LAMP, when: { always: true } }],
    };
    const r = toolsRig({ story: lit });
    expect(r.at(CUP)).toBe(LAMP);
    expect(isEditedCell(r.world.edits, ...CUP)).toBe(true);
    expect(take(r, CUP)).toBe('unbreakable');
  });
});

describe("the trial's lamps stay (H5 AC5.3)", () => {
  it('no burning lamp of the Old Works comes off, also with `handLamps`', () => {
    const world: World = worksWorld();
    const { from } = worksMarker('yard.walls');
    let seen = 0;
    const env = {
      mode: () => 'gathering' as const,
      progress: () => EMPTY_PROGRESS,
      cell: (x: number, y: number, z: number) => world.getBlock(x, y, z),
      placed: (x: number, y: number, z: number) => isEditedCell(world.edits, x, y, z),
    };
    const player = {
      feet: { x: from[0], y: from[1], z: from[2] },
      record: createPlayerRecord('gathering'),
    };
    expect(
      new StoryRunner(sessionStoryOf(STORY_3_TRIAL), env, { blockAt: () => null }).handLamp(player),
    ).toBeUndefined();
    const config = sessionStoryOf({ ...STORY_3_TRIAL, handLamps: true });
    const comesOff = new StoryRunner(config, env, { blockAt: () => null }).handLamp(player);
    for (const chunk of world.allChunks()) {
      for (let i = 0; i < chunk.blocks.length; i++) {
        if (chunk.blocks[i] !== LAMP) continue;
        const [x, y, z] = [chunk.cx * 16 + (i & 15), i >> 8, chunk.cz * 16 + ((i >> 4) & 15)];
        expect(world.getBlock(x, y, z)).toBe(LAMP);
        expect(comesOff?.(x, y, z), `${x},${y},${z}`).toBe(false);
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(5);
  });
});
