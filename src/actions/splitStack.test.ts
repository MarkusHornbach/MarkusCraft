// Language 1a: a chosen number of items (`moveSome`, `chestMoveSome`, `discardSome`): every row of
// the plan's table in both directions, the food limit, and that no sequence loses an item.
import { describe, expect, it } from 'vitest';
import { CHEST_SLOTS, INVENTORY_SLOTS, STACK_SIZE } from '../game/config';
import { Item, stackSizeOf } from '../items/items';
import { EMPTY_PROGRESS } from '../progress/progress';
import { eventsOf } from '../progress/events';
import { STORY3_RULES } from '../story/story3/rules';
import { mulberry32, randInt } from '../util/rng';
import { Block } from '../world/blocks';
import { type ChestState, emptyChest } from '../world/blockState';
import { createChunk } from '../world/chunk';
import { World } from '../world/World';
import { type Action, decodeAction } from './actions';
import { type ActionContext, type ActionResult, applyAction } from './apply';
import {
  type GameMode,
  type ItemStack,
  type PlayerRecord,
  createPlayerRecord,
} from './playerRecord';
import { LocalSession } from './Session';

const CHEST = { x: 2, y: 10, z: 0 };
const pose = { x: 0.5, y: 10, z: 0.5 };
const stone = (count: number): ItemStack => ({ item: Block.STONE, count });
const planks = (count: number): ItemStack => ({ item: Block.PLANKS, count });
const meat = (count: number): ItemStack => ({ item: Item.RAW_MEAT, count });

type Stacks = Record<number, ItemStack>;

function chestOf(stacks: Stacks): ChestState {
  const slots = emptyChest().slots.slice();
  for (const [slot, stack] of Object.entries(stacks)) slots[Number(slot)] = stack;
  return { kind: 'chest', slots };
}

function recordOf(mode: GameMode, stacks: Stacks): PlayerRecord {
  const record = createPlayerRecord(mode);
  const slots = record.slots.map((_, i) => stacks[i] ?? null);
  return { ...record, slots, breaking: { x: 1, y: 9, z: 0, startMs: 0 } };
}

function ctxOf(mine: Stacks, chest: Stacks = {}, extra: Partial<ActionContext> = {}) {
  const mode = extra.mode ?? 'gathering';
  const state = chestOf(chest);
  const ctx: ActionContext = {
    world: {
      getBlock: (x, y, z) =>
        x === CHEST.x && y === CHEST.y && z === CHEST.z
          ? Block.CHEST
          : y <= 9
            ? Block.STONE
            : Block.AIR,
    },
    mode,
    pose,
    record: recordOf(mode, mine),
    players: [pose],
    progress: EMPTY_PROGRESS,
    states: {
      getState: (x, y, z) => (x === CHEST.x && y === CHEST.y && z === CHEST.z ? state : null),
    },
    ...extra,
  };
  return ctx;
}

/** The four ways of a part of a stack: the kind of action and the sides it goes between. */
const WAYS = [
  { name: 'moveSome', fromChest: false, toChest: false, plain: true },
  { name: 'inside the player on the chest screen', fromChest: false, toChest: false, plain: false },
  { name: 'inside the chest', fromChest: true, toChest: true, plain: false },
  { name: 'into the chest', fromChest: false, toChest: true, plain: false },
  { name: 'out of the chest', fromChest: true, toChest: false, plain: false },
] as const;
type Way = (typeof WAYS)[number];

/** A way tried with a source stack in slot 4 and a target stack in slot 7. */
function tryWay(
  way: Way,
  there: { source: ItemStack | null; target: ItemStack | null },
  ask: { item: number; count: number; from?: number; to?: number },
  extra: Partial<ActionContext> = {},
) {
  const mine: Stacks = {};
  const chest: Stacks = {};
  if (there.source) (way.fromChest ? chest : mine)[4] = there.source;
  if (there.target) (way.toChest ? chest : mine)[7] = there.target;
  const ctx = ctxOf(mine, chest, extra);
  const { from = 4, to = 7, item, count } = ask;
  const action: Action = way.plain
    ? { kind: 'moveSome', from, to, item, count }
    : {
        kind: 'chestMoveSome',
        ...CHEST,
        from,
        fromChest: way.fromChest,
        to,
        toChest: way.toChest,
        item,
        count,
      };
  const result = applyAction(ctx, action, 0);
  const player = (result.ok && result.player) || ctx.record;
  const stored = result.ok ? result.states?.[0]?.state : null;
  const chestSlots = stored?.slots ?? chestOf(chest).slots;
  return {
    ctx,
    action,
    result,
    source: (way.fromChest ? chestSlots : player.slots)[4],
    target: (way.toChest ? chestSlots : player.slots)[7],
    player,
  };
}

const reasonOf = (r: ActionResult): string => (r.ok ? 'ok' : r.reason);

describe.each(WAYS)('Language 1a AC1.1: a part of a stack, $name', (way) => {
  it('an empty target takes the count; the whole stack empties the source', () => {
    const some = tryWay(way, { source: stone(64), target: null }, { ...stone(12) });
    expect([some.source, some.target]).toEqual([stone(52), stone(12)]);
    const all = tryWay(way, { source: stone(64), target: null }, { ...stone(64) });
    expect([all.source, all.target]).toEqual([null, stone(64)]);
  });

  it('the same item merges up to the stack size; a full stack answers full', () => {
    const fits = tryWay(way, { source: stone(20), target: stone(5) }, { ...stone(8) });
    expect([fits.source, fits.target]).toEqual([stone(12), stone(13)]);
    const part = tryWay(way, { source: stone(20), target: stone(STACK_SIZE - 3) }, { ...stone(8) });
    expect([part.source, part.target]).toEqual([stone(17), stone(STACK_SIZE)]);
    const none = tryWay(way, { source: stone(20), target: stone(STACK_SIZE) }, { ...stone(8) });
    expect(reasonOf(none.result)).toBe('full');
  });

  it('another item answers occupied, also for the whole stack: nothing is swapped', () => {
    for (const count of [8, 20]) {
      const r = tryWay(way, { source: stone(20), target: planks(1) }, { ...stone(count) });
      expect(reasonOf(r.result)).toBe('occupied');
    }
  });

  it('another item, nothing or too few at the source answers missing', () => {
    const ask = { ...stone(8) };
    for (const source of [planks(20), null, stone(7)]) {
      expect(reasonOf(tryWay(way, { source, target: null }, ask).result)).toBe('missing');
    }
  });

  it('the same slot, or a slot that does not exist, answers invalid', () => {
    const there = { source: stone(20), target: null };
    if (way.fromChest === way.toChest) {
      expect(reasonOf(tryWay(way, there, { ...stone(8), to: 4 }).result)).toBe('invalid');
    }
    const past = { from: way.fromChest ? CHEST_SLOTS : INVENTORY_SLOTS };
    expect(reasonOf(tryWay(way, there, { ...stone(8), ...past }).result)).toBe('invalid');
    const end = { to: way.toChest ? CHEST_SLOTS : INVENTORY_SLOTS };
    expect(reasonOf(tryWay(way, there, { ...stone(8), ...end }).result)).toBe('invalid');
  });

  it('Creative answers mode', () => {
    const r = tryWay(
      way,
      { source: stone(20), target: null },
      { ...stone(8) },
      { mode: 'creative' },
    );
    expect(reasonOf(r.result)).toBe('mode');
  });

  it('clears a break in progress when the player has other items; the inputs stay as they were', () => {
    const r = tryWay(way, { source: stone(20), target: null }, { ...stone(8) });
    const mineChanged = !(way.fromChest && way.toChest);
    expect(r.player.breaking === null).toBe(mineChanged);
    expect(r.ctx.record.breaking).not.toBeNull();
    const before = way.fromChest
      ? r.ctx.states?.getState(CHEST.x, CHEST.y, CHEST.z)?.slots[4]
      : r.ctx.record.slots[4];
    expect(before).toEqual(stone(20));
  });

  it('is a store event with what the chest gained, only on the way into the chest', () => {
    const r = tryWay(way, { source: stone(20), target: stone(STACK_SIZE - 3) }, { ...stone(8) });
    const into = !way.fromChest && way.toChest;
    expect(eventsOf(r.action, r.result, r.ctx)).toEqual(
      into ? [{ kind: 'store', item: Block.STONE, count: 3 }] : [],
    );
  });
});

describe('Language 1a AC1.1: decoding, discardSome and the chest cell', () => {
  const kinds = [
    { kind: 'moveSome', from: 0, to: 1, item: 3, count: 5 },
    {
      kind: 'chestMoveSome',
      ...CHEST,
      from: 0,
      fromChest: true,
      to: 1,
      toChest: false,
      item: 3,
      count: 5,
    },
    { kind: 'discardSome', slot: 0, item: 3, count: 5 },
  ] as const;

  it.each(kinds)('decodeAction takes $kind with a whole count from 1 to a full stack only', (a) => {
    for (const count of [1, STACK_SIZE]) {
      expect(decodeAction({ ...a, count })).toEqual({ ok: true, action: { ...a, count } });
    }
    for (const count of [0, -1, 1.5, STACK_SIZE + 1, NaN, '5', null]) {
      expect(decodeAction({ ...a, count }).ok, String(count)).toBe(false);
    }
    expect(decodeAction({ ...a, extra: 1 }).ok).toBe(false);
    expect(decodeAction({ ...a, item: 0 }).ok).toBe(false);
  });

  it('discardSome throws away the count, all of it too, and only what is there', () => {
    const drop = (count: number, item: number = Block.STONE, slot = 4, mode?: GameMode) =>
      applyAction(
        ctxOf({ 4: stone(20) }, {}, mode ? { mode } : {}),
        { kind: 'discardSome', slot, item, count },
        0,
      );
    const some = drop(5);
    expect(some.ok && some.player?.slots[4]).toEqual(stone(15));
    expect(some.ok && some.player?.breaking).toBeNull();
    const all = drop(20);
    expect(all.ok && all.player?.slots[4]).toBeNull();
    expect(reasonOf(drop(21))).toBe('missing');
    expect(reasonOf(drop(5, Block.PLANKS))).toBe('missing');
    expect(reasonOf(drop(5, Block.STONE, 5))).toBe('missing');
    expect(reasonOf(drop(5, Block.STONE, INVENTORY_SLOTS))).toBe('invalid');
    expect(reasonOf(drop(5, Block.STONE, 4, 'creative'))).toBe('mode');
  });

  it('chestMoveSome keeps the rules of the cell: reach, and only a chest', () => {
    const ctx = ctxOf({ 4: stone(20) });
    const a = { ...kinds[1], fromChest: false, toChest: true, from: 4, to: 0 };
    expect(reasonOf(applyAction(ctx, { ...a, x: 40 }, 0))).toBe('reach');
    expect(reasonOf(applyAction(ctx, { ...a, x: 1 }, 0))).toBe('invalid');
  });
});

describe('Language 1a AC1.4: the food limit', () => {
  const rules = { rules: STORY3_RULES };
  const take = (carried: number, count: number, to = 9): ReturnType<typeof applyAction> =>
    applyAction(
      ctxOf(carried > 0 ? { 0: meat(carried) } : {}, { 3: meat(8) }, rules),
      {
        kind: 'chestMoveSome',
        ...CHEST,
        from: 3,
        fromChest: true,
        to,
        toChest: false,
        item: Item.RAW_MEAT,
        count,
      },
      0,
    );

  it('with 4 carried, taking 5 of 8 moves 2, leaves 6 and says so', () => {
    expect(STORY3_RULES.foodMax).toBe(6);
    const r = take(4, 5);
    if (!r.ok) throw new Error(r.reason);
    expect(r.foodLeft).toBe(true);
    expect(r.player?.slots[9]).toEqual(meat(2));
    expect(r.states?.[0].state?.slots[3]).toEqual(meat(6));
    // Onto the carried stack as well.
    const onto = take(4, 5, 0);
    expect(onto.ok && onto.player?.slots[0]).toEqual(meat(6));
  });

  it('with 6 carried it is refused; within the limit nothing is said', () => {
    expect(reasonOf(take(6, 5))).toBe('food');
    const r = take(4, 2);
    expect(r.ok && r.foodLeft).toBeUndefined();
  });

  it('putting food away and moving it inside a side is free', () => {
    const ctx = ctxOf({ 0: meat(6) }, { 3: meat(8) }, rules);
    const some = { item: Item.RAW_MEAT, count: 4 };
    const away: Action[] = [
      { kind: 'chestMoveSome', ...CHEST, from: 0, fromChest: false, to: 0, toChest: true, ...some },
      { kind: 'chestMoveSome', ...CHEST, from: 3, fromChest: true, to: 0, toChest: true, ...some },
      { kind: 'moveSome', from: 0, to: 9, ...some },
    ];
    for (const action of away) {
      const r = applyAction(ctx, action, 0);
      expect(r.ok && r.foodLeft, JSON.stringify(action)).toBeUndefined();
    }
  });
});

describe('Language 1a AC1.2: no sequence of moves loses or doubles an item', () => {
  it('2 000 random actions keep every sum (what was thrown away counted) and every stack size', () => {
    const world = new World(1);
    for (let cx = -1; cx <= 1; cx++) {
      for (let cz = -1; cz <= 1; cz++) world.addChunk(createChunk(cx, cz));
    }
    world.setBlock(CHEST.x, CHEST.y, CHEST.z, Block.CHEST);
    world.setState(CHEST.x, CHEST.y, CHEST.z, chestOf({ 0: stone(64), 5: planks(99), 6: meat(7) }));
    const start = recordOf('gathering', {
      0: stone(99),
      3: planks(12),
      9: stone(30),
      20: { item: Item.STONE_SWORD, count: 1 },
      30: meat(40),
    });
    const accepted = new Map<string, number>();
    const binned = new Map<number, number>();
    const session = new LocalSession(
      { world, mode: 'gathering', pose: () => pose, nowMs: () => 0 },
      { ...start, breaking: null },
      {
        onBlocks: () => {},
        onPlayer: () => {},
        onResult: (a, r) => {
          if (r.ok) accepted.set(a.kind, (accepted.get(a.kind) ?? 0) + 1);
        },
      },
    );
    const chestSlots = () => world.getState(CHEST.x, CHEST.y, CHEST.z)?.slots ?? [];
    const sums = (): Map<number, number> => {
      const out = new Map(binned);
      for (const s of [...session.record.slots, ...chestSlots()]) {
        if (!s) continue;
        expect(s.count).toBeGreaterThan(0);
        expect(s.count).toBeLessThanOrEqual(stackSizeOf(s.item));
        out.set(s.item, (out.get(s.item) ?? 0) + s.count);
      }
      return new Map([...out].sort(([a], [b]) => a - b));
    };
    const before = sums();
    const rng = mulberry32(20261223);
    for (let i = 0; i < 2000; i++) {
      const roll = randInt(rng, 100);
      const fromChest = roll < 60 && randInt(rng, 2) === 0;
      const toChest = randInt(rng, 2) === 0;
      const pool = fromChest ? chestSlots() : session.record.slots;
      // Mostly a filled slot; its item as the screen shows it, sometimes a stale one.
      const filled = [...pool.keys()].filter((s) => pool[s]);
      const from =
        filled.length > 0 && randInt(rng, 10) > 0
          ? filled[randInt(rng, filled.length)]
          : randInt(rng, pool.length);
      const stack = pool[from] ?? null;
      const item = randInt(rng, 12) === 0 ? Block.DIRT : (stack?.item ?? Block.STONE);
      const count = 1 + randInt(rng, Math.min(STACK_SIZE, (stack?.count ?? 5) + 2));
      const to = randInt(rng, toChest ? CHEST_SLOTS : INVENTORY_SLOTS);
      const across = { ...CHEST, from, fromChest, to, toChest, item };
      let action: Action;
      if (roll < 40) action = { kind: 'chestMoveSome', ...across, count };
      else if (roll < 50) action = { kind: 'chestMove', ...across };
      else if (roll < 60) action = { kind: 'quickMove', ...CHEST, slot: from, fromChest, item };
      else if (roll < 85) {
        action = { kind: 'moveSome', from, to: randInt(rng, INVENTORY_SLOTS), item, count };
      } else if (roll < 95) action = { kind: 'moveStack', from, to: randInt(rng, INVENTORY_SLOTS) };
      else if (roll < 97) action = { kind: 'takeAll', ...CHEST };
      else {
        action = { kind: 'discardSome', slot: from, item, count: Math.min(count, 2) };
        if (stack?.item === item && stack.count >= action.count) {
          binned.set(item, (binned.get(item) ?? 0) + action.count);
        }
      }
      expect(decodeAction(action).ok).toBe(true);
      session.submit(action);
      expect(sums()).toEqual(before);
    }
    // Every kind took part, the new ones often.
    for (const kind of ['chestMove', 'quickMove', 'takeAll', 'moveStack', 'discardSome']) {
      expect(accepted.get(kind) ?? 0, kind).toBeGreaterThan(5);
    }
    for (const kind of ['chestMoveSome', 'moveSome']) {
      expect(accepted.get(kind) ?? 0, kind).toBeGreaterThan(100);
    }
  });
});
