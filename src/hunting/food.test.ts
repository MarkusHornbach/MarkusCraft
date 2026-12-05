// Food, the action eat and the hold-to-eat timer (Phase 9C1 AC3.2).
import { describe, expect, it } from 'vitest';
import { COOKED_MEAT_HEAL, EAT_MS, HEALTH_MAX, RAW_MEAT_HEAL } from '../game/config';
import { decodeAction } from '../actions/actions';
import { type ActionContext, type ActionResult, applyAction } from '../actions/apply';
import { type GameMode, type PlayerRecord, createPlayerRecord } from '../actions/playerRecord';
import { FRESH_VITALS } from '../health/vitals';
import { Item } from '../items/items';
import { EMPTY_PROGRESS } from '../progress/progress';
import { Block } from '../world/blocks';
import { EatTimer } from './eatTimer';
import { FOODS, healOf, isFood } from './food';

const STEP = 1000 / 60;

function record(health: number, count = 3, item: number = Item.RAW_MEAT): PlayerRecord {
  const base = createPlayerRecord('gathering');
  const slots = base.slots.slice();
  slots[2] = { item, count };
  return {
    ...base,
    slots,
    health,
    selectedSlot: 2,
    breaking: { x: 1, y: 2, z: 3, startMs: 10 },
  };
}

function context(rec: PlayerRecord, mode: GameMode = 'gathering'): ActionContext {
  const pose = { x: 0.5, y: 10, z: 0.5 };
  return Object.freeze({
    world: { getBlock: () => Block.AIR },
    mode,
    pose,
    record: Object.freeze(rec),
    players: [pose],
    progress: EMPTY_PROGRESS,
    vitals: FRESH_VITALS,
  });
}

function reason(result: ActionResult): string | null {
  return result.ok ? null : result.reason;
}

describe('food (Phase 9C1 AC3.2)', () => {
  it('raw meat heals 2, cooked meat 6, salve moss 12 (9E1 AC4.1), nothing else is food', () => {
    expect(FOODS).toEqual([Item.RAW_MEAT, Item.COOKED_MEAT, Item.SALVE_MOSS]);
    expect(healOf(Item.SALVE_MOSS)).toBe(12);
    expect(healOf(Item.RAW_MEAT)).toBe(RAW_MEAT_HEAL);
    expect(healOf(Item.COOKED_MEAT)).toBe(COOKED_MEAT_HEAL);
    expect([RAW_MEAT_HEAL, COOKED_MEAT_HEAL]).toEqual([2, 6]);
    for (const item of [
      null,
      Block.DIRT,
      Item.TUFT,
      Item.ANTLER,
      Item.ANTLER_SPEAR,
      Item.IRON_SWORD,
      9999,
    ]) {
      expect(isFood(item)).toBe(false);
    }
  });

  it('eat decodes slot and item and nothing more', () => {
    expect(decodeAction({ kind: 'eat', slot: 2, item: Item.RAW_MEAT }).ok).toBe(true);
    for (const junk of [
      { kind: 'eat', slot: 2 },
      { kind: 'eat', slot: -1, item: Item.RAW_MEAT },
      { kind: 'eat', slot: 99, item: Item.RAW_MEAT },
      { kind: 'eat', slot: 2, item: Item.RAW_MEAT, heal: 20 },
    ]) {
      expect(decodeAction(junk).ok, JSON.stringify(junk)).toBe(false);
    }
  });

  it('eat takes one piece and heals, capped at the maximum; a break goes on', () => {
    const result = applyAction(
      context(record(10)),
      { kind: 'eat', slot: 2, item: Item.RAW_MEAT },
      0,
    );
    if (!result.ok || !result.player) throw new Error('refused');
    expect(result.player.health).toBe(12);
    expect(result.player.slots[2]).toEqual({ item: Item.RAW_MEAT, count: 2 });
    expect(result.player.breaking).toEqual({ x: 1, y: 2, z: 3, startMs: 10 });
    const cooked = applyAction(
      context(record(HEALTH_MAX - 1, 1, Item.COOKED_MEAT)),
      { kind: 'eat', slot: 2, item: Item.COOKED_MEAT },
      0,
    );
    if (!cooked.ok || !cooked.player) throw new Error('refused');
    expect(cooked.player.health).toBe(HEALTH_MAX);
    expect(cooked.player.slots[2]).toBeNull();
  });

  it('refuses mode, invalid, missing and healthy in that order', () => {
    const eat = { kind: 'eat', slot: 2, item: Item.RAW_MEAT } as const;
    expect(reason(applyAction(context(record(HEALTH_MAX), 'creative'), eat, 0))).toBe('mode');
    expect(
      reason(applyAction(context(record(5, 3, Item.TUFT)), { ...eat, item: Item.TUFT }, 0)),
    ).toBe('invalid');
    expect(reason(applyAction(context(record(5)), { ...eat, item: Item.COOKED_MEAT }, 0))).toBe(
      'missing',
    );
    expect(reason(applyAction(context(record(5)), { ...eat, slot: 3 }, 0))).toBe('missing');
    expect(reason(applyAction(context(record(HEALTH_MAX)), eat, 0))).toBe('healthy');
    expect(reason(applyAction(context(record(HEALTH_MAX - 1)), eat, 0))).toBeNull();
  });
});

describe('the eat timer (Phase 9C1 AC3.2)', () => {
  const hold = { held: true, slot: 2, item: Item.RAW_MEAT, allowed: true, full: false };

  function stepsUntilEat(timer: EatTimer, input = hold): number {
    for (let i = 1; i < 1000; i++) if (timer.step(input, STEP) === 'eat') return i;
    return -1;
  }

  it('fills over EAT_MS, eats, then starts again while held', () => {
    const timer = new EatTimer();
    expect(timer.progress).toBeNull();
    const first = stepsUntilEat(timer);
    expect(first).toBe(Math.ceil(EAT_MS / STEP) + 1);
    expect(timer.progress).toBe(0);
    expect(stepsUntilEat(timer)).toBe(Math.ceil(EAT_MS / STEP));
  });

  it('release, another slot, another item and not allowed cancel the bar', () => {
    for (const change of [
      { held: false },
      { slot: 3 },
      { item: Item.COOKED_MEAT },
      { allowed: false },
      { item: Block.DIRT },
    ]) {
      const timer = new EatTimer();
      for (let i = 0; i < 30; i++) timer.step(hold, STEP);
      expect(timer.progress).toBeGreaterThan(0.3);
      timer.step({ ...hold, ...change }, STEP);
      expect(timer.progress ?? 0, JSON.stringify(change)).toBe(0);
    }
  });

  it('at full health: no bar, notHurt once per press', () => {
    const timer = new EatTimer();
    const full = { ...hold, full: true };
    expect(timer.step(full, STEP)).toBe('notHurt');
    for (let i = 0; i < 100; i++) expect(timer.step(full, STEP)).toBeNull();
    expect(timer.progress).toBeNull();
    timer.step({ ...full, held: false }, STEP);
    expect(timer.step(full, STEP)).toBe('notHurt');
    // Hurt during the press: the bar starts.
    timer.step(hold, STEP);
    expect(timer.progress).toBe(0);
  });
});
