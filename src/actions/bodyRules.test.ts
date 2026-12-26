// Trial 1c in the action layer and the local session: the food limit over every way in, the fed
// fire (cost, refusals, binding, hint), death and level-ups in a story world.
import { describe, expect, it } from 'vitest';
import { STORY3_FIRE_HEAL_MS, STORY3_FOOD_MAX } from '../game/config';
import { SpeciesId } from '../creatures/species';
import { FRESH_VITALS } from '../health/vitals';
import { allowedCount, foodCount } from '../hunting/foodLimit';
import { Item } from '../items/items';
import { RECIPES } from '../items/recipes';
import { EMPTY_PROGRESS } from '../progress/progress';
import { LEVELS } from '../progress/tables';
import { FIRE_HINT_FLAG } from '../story/flags';
import { layoutOf } from '../story/baseLayout';
import { STORY3_RULES } from '../story/story3/rules';
import { KIT_BODY } from '../story/testStories';
import { Block } from '../world/blocks';
import { type BlockState, emptyChest } from '../world/blockState';
import { World } from '../world/World';
import type { Action } from './actions';
import { type ActionContext, type ActionResult, applyAction } from './apply';
import { type ItemStack, type PlayerRecord, createPlayerRecord } from './playerRecord';
import { LocalSession } from './Session';
import { sessionStoryOf } from './storyRunner';
import { english } from '../text/text';

const pose = { x: 0.5, y: 10, z: 0.5 };
const CHEST = { x: 2, y: 10, z: 0 };
const FIRE = { x: 0, y: 10, z: 2 };
const HOP = 7;
const RAW = Item.RAW_MEAT;
const COOKED = Item.COOKED_MEAT;
const cookId = RECIPES.find((r) => r.result.item === COOKED)?.id ?? -1;

const stack = (item: number, count: number): ItemStack => ({ item, count });

function recordOf(stacks: Record<number, ItemStack | null>, extra: Partial<PlayerRecord> = {}) {
  const record = createPlayerRecord('gathering');
  const slots: (ItemStack | null)[] = record.slots.map(() => null);
  for (const [slot, s] of Object.entries(stacks)) slots[Number(slot)] = s;
  return { ...record, slots, ...extra };
}

/** A chest, a campfire and a dying-easy Tufthop around the player, in a story with the rules. */
function ctxOf(
  record: PlayerRecord,
  chest: Record<number, ItemStack> = {},
  extra: Partial<ActionContext> = {},
): ActionContext {
  const slots = emptyChest().slots.slice();
  for (const [slot, s] of Object.entries(chest)) slots[Number(slot)] = s;
  const state: BlockState = { kind: 'chest', slots };
  const is = (c: typeof CHEST, x: number, y: number, z: number): boolean =>
    c.x === x && c.y === y && c.z === z;
  return {
    world: {
      getBlock: (x, y, z) =>
        is(CHEST, x, y, z)
          ? Block.CHEST
          : is(FIRE, x, y, z)
            ? Block.CAMPFIRE
            : y <= 9
              ? Block.STONE
              : Block.AIR,
    },
    mode: 'gathering',
    pose,
    record,
    players: [pose],
    progress: { ...EMPTY_PROGRESS },
    states: { getState: (x, y, z) => (is(CHEST, x, y, z) ? state : null) },
    vitals: FRESH_VITALS,
    creatures: {
      get: (id) =>
        id === HOP
          ? { species: SpeciesId.TUFTHOP, x: 0.5, y: 10, z: 2.5, health: 1, dying: false }
          : null,
    },
    rules: STORY3_RULES,
    ...extra,
  };
}

const act = (ctx: ActionContext, action: Action, nowMs = 0): ActionResult =>
  applyAction(ctx, action, nowMs);
const foodAfter = (ctx: ActionContext, r: ActionResult): number =>
  foodCount((r.ok && r.player ? r.player : ctx.record).slots);
const chestAfter = (r: ActionResult) => {
  if (!r.ok) throw new Error(r.reason);
  const state = r.states?.[0]?.state;
  return state?.kind === 'chest' ? state.slots.filter(Boolean) : null;
};

/** Every kind of action with ways it could bring food; the type names a kind left out. */
const WAYS: Record<Action['kind'], readonly Action[]> = {
  selectSlot: [{ kind: 'selectSlot', slot: 1 }],
  break: [{ kind: 'break', ...CHEST }],
  startBreak: [{ kind: 'startBreak', ...CHEST }],
  place: [{ kind: 'place', x: 0, y: 10, z: 1, block: Block.TORCH }],
  moveStack: [
    { kind: 'moveStack', from: 0, to: 9 },
    { kind: 'moveStack', from: 0, to: 1 },
  ],
  discard: [{ kind: 'discard', slot: 0 }],
  moveSome: [{ kind: 'moveSome', from: 0, to: 9, item: COOKED, count: 2 }],
  discardSome: [{ kind: 'discardSome', slot: 0, item: COOKED, count: 1 }],
  setBarSlot: [{ kind: 'setBarSlot', slot: 0, block: COOKED }],
  craft: [{ kind: 'craft', recipe: cookId }],
  track: [{ kind: 'track', task: null }],
  chestMove: [0, 1, 2].flatMap((from) =>
    [0, 1, 5, 9].map((to): Action => ({
      kind: 'chestMove',
      ...CHEST,
      from,
      fromChest: true,
      to,
      toChest: false,
      item: from === 1 ? RAW : COOKED,
    })),
  ),
  chestMoveSome: [1, 4, 7].flatMap((count) =>
    [0, 1, 9].map((to): Action => ({
      kind: 'chestMoveSome',
      ...CHEST,
      from: 2,
      fromChest: true,
      to,
      toChest: false,
      item: COOKED,
      count,
    })),
  ),
  quickMove: [
    { kind: 'quickMove', ...CHEST, slot: 0, fromChest: true, item: COOKED },
    { kind: 'quickMove', ...CHEST, slot: 1, fromChest: true, item: RAW },
  ],
  takeAll: [{ kind: 'takeAll', ...CHEST }],
  openChest: [{ kind: 'openChest', ...CHEST }],
  closeChest: [{ kind: 'closeChest' }],
  hurt: [{ kind: 'hurt', cause: 'drown' }],
  hit: [{ kind: 'hit', creature: HOP }],
  eat: [{ kind: 'eat', slot: 0 }],
  read: [{ kind: 'read', ...CHEST }],
  hint: [{ kind: 'hint', task: 1000 }],
  rest: [{ kind: 'rest', ...FIRE }],
  travel: [{ kind: 'travel', ...FIRE, to: 'far' }],
} as unknown as Record<Action['kind'], readonly Action[]>;

const CHEST_FOOD = { 0: stack(COOKED, 5), 1: stack(RAW, 4), 2: stack(COOKED, 64) };

describe('Trial 1c AC3.2: no way in gives a seventh piece of food', () => {
  it('over every action, from any number of pieces carried', () => {
    let gained = 0;
    for (const [kind, actions] of Object.entries(WAYS)) {
      expect(actions.length, kind).toBeGreaterThan(0);
      for (const action of actions) {
        for (let raw = 0; raw <= STORY3_FOOD_MAX; raw++) {
          for (let cooked = 0; raw + cooked <= STORY3_FOOD_MAX; cooked++) {
            const record = recordOf({
              0: cooked > 0 ? stack(COOKED, cooked) : null,
              1: raw > 0 ? stack(RAW, raw) : null,
              2: stack(Block.TORCH, 3),
            });
            const ctx = ctxOf(record, CHEST_FOOD);
            const after = foodAfter(ctx, act(ctx, action, 0));
            expect(after, `${JSON.stringify(action)} with ${raw} + ${cooked}`).toBeLessThanOrEqual(
              STORY3_FOOD_MAX,
            );
            if (after > raw + cooked) gained++;
          }
        }
      }
    }
    // The ways do bring food where there is room.
    expect(gained).toBeGreaterThan(50);
  });

  it('nor does the count the test tools give by', () => {
    const slots = recordOf({ 0: stack(COOKED, 4) }).slots;
    expect(allowedCount(slots, RAW, 64, STORY3_FOOD_MAX)).toBe(2);
    expect(allowedCount(slots, Block.DIRT, 64, STORY3_FOOD_MAX)).toBe(64);
    expect(allowedCount(slots, RAW, 64, undefined)).toBe(64);
  });

  it('what does not fit from a chest stays in the chest, and the result says so', () => {
    const record = recordOf({ 0: stack(COOKED, 4) });
    const all = act(ctxOf(record, { 0: stack(COOKED, 5), 3: stack(Block.TORCH, 3) }), {
      kind: 'takeAll',
      ...CHEST,
    });
    expect(all.ok && all.foodLeft).toBe(true);
    expect(chestAfter(all)).toEqual([stack(COOKED, 3)]);
    const quick = act(ctxOf(record, { 0: stack(RAW, 4) }), {
      kind: 'quickMove',
      ...CHEST,
      slot: 0,
      fromChest: true,
      item: RAW,
    });
    expect(quick.ok && quick.foodLeft).toBe(true);
    expect(chestAfter(quick)).toEqual([stack(RAW, 2)]);
    const move = (to: number, own: PlayerRecord): ActionResult =>
      act(ctxOf(own, { 0: stack(RAW, 4) }), {
        kind: 'chestMove',
        ...CHEST,
        from: 0,
        fromChest: true,
        to,
        toChest: false,
        item: RAW,
      });
    expect(chestAfter(move(9, record))).toEqual([stack(RAW, 2)]);
    // A swap that would bring too much is refused whole.
    const torches = recordOf({ 0: stack(COOKED, 4), 1: stack(Block.TORCH, 1) });
    expect(move(1, torches)).toMatchObject({ ok: false, reason: 'food' });
  });

  it('a full player is told, and may still put food away', () => {
    const full = recordOf({ 0: stack(COOKED, 6) });
    const take = act(ctxOf(full, { 0: stack(RAW, 1) }), { kind: 'takeAll', ...CHEST });
    expect(take).toMatchObject({ ok: false, reason: 'food' });
    const put = act(ctxOf(full), {
      kind: 'quickMove',
      ...CHEST,
      slot: 0,
      fromChest: false,
      item: COOKED,
    });
    expect(put.ok).toBe(true);
  });

  it('a kill beyond the limit loses the meat, not the rest', () => {
    const full = recordOf({ 1: stack(COOKED, 6), 0: stack(Item.STONE_SWORD, 1) });
    const kill = act(ctxOf(full), { kind: 'hit', creature: HOP });
    if (!kill.ok) throw new Error(kill.reason);
    expect(kill.creature?.killed).toBe(true);
    expect(kill.foodLeft).toBe(true);
    expect(kill.notices.map((n) => n.item)).toEqual([Item.TUFT]);
  });

  it('without the rule nothing is limited (the adventure)', () => {
    const full = recordOf({ 0: stack(COOKED, 6) });
    const ctx = ctxOf(full, CHEST_FOOD, { rules: undefined });
    const all = act(ctx, { kind: 'takeAll', ...CHEST });
    expect(foodAfter(ctx, all)).toBe(6 + 73);
    expect(all.ok && all.foodLeft).toBeFalsy();
  });
});

describe('Trial 1c: the use of a campfire', () => {
  const wood = (count: number, health: number, extra: Partial<PlayerRecord> = {}) =>
    recordOf({ 0: stack(Item.HEARTWOOD, count) }, { health, selectedSlot: 0, ...extra });
  const REST: Action = { kind: 'rest', ...FIRE };
  const woodLeft = (r: ActionResult): number | undefined =>
    r.ok ? r.player?.slots[0]?.count : undefined;

  it('with heartwood in the hand spends one and binds the waking place', () => {
    const r = act(ctxOf(wood(3, 8)), REST, 5000);
    expect(r).toMatchObject({ ok: true, fire: 'fed' });
    expect(woodLeft(r)).toBe(2);
    expect(r.ok && r.player?.respawn).toEqual([FIRE.x, FIRE.y, FIRE.z]);
    expect(r.ok && r.vitals?.fed).toEqual({ startMs: 5000, points: 12, given: 0 });
  });

  it('spends nothing at full health, with an enemy near or while it burns, and binds all the same', () => {
    const fed = { ...FRESH_VITALS, fed: { startMs: 0, points: 12, given: 0 } };
    for (const [fire, ctx] of [
      ['full', ctxOf(wood(3, 20))],
      ['danger', ctxOf(wood(3, 8), {}, { targeted: true })],
      ['burning', ctxOf(wood(3, 8), {}, { vitals: fed })],
    ] as const) {
      const r = act(ctx, REST, 0);
      expect(r, fire).toMatchObject({ ok: true, fire });
      expect(woodLeft(r), fire).toBe(3);
      expect(r.ok && r.player?.respawn, fire).toEqual([FIRE.x, FIRE.y, FIRE.z]);
    }
  });

  it('rests as today with anything else in the hand, and without the rule', () => {
    const carried = wood(3, 8, { selectedSlot: 1 });
    for (const ctx of [
      ctxOf(carried, {}, { time: 0.7 }),
      ctxOf(wood(3, 8), {}, { time: 0.7, rules: undefined }),
    ]) {
      const r = act(ctx, REST, 0);
      expect(r).toMatchObject({ ok: true, rest: 'resting' });
      expect(r.ok && r.fire).toBeUndefined();
      expect(woodLeft(r)).toBe(3);
    }
  });
});

describe('Trial 1c: a story world played alone', () => {
  const layout = layoutOf(KIT_BODY);
  const at = (m: string) => layout.markers.get(`hearth.${m}`)?.from ?? [0, 0, 0];

  function rig(stacks: Record<number, ItemStack>, extra: Partial<PlayerRecord> = {}) {
    const world = new World(KIT_BODY.seed, {
      version: 5,
      story: KIT_BODY.id,
      base: KIT_BODY.base,
    });
    for (let z = -1; z <= 1; z++) for (let x = -1; x <= 2; x++) world.generate(x, z);
    const [x, y, z] = at('stand');
    const stand = { x: x + 0.5, y, z: z + 0.5 };
    const log = {
      now: 0,
      results: [] as ActionResult[],
      says: [] as string[],
      deaths: [] as unknown[],
      tells: [] as string[],
    };
    const session: LocalSession = new LocalSession(
      { world, mode: 'gathering', pose: () => stand, nowMs: () => log.now },
      recordOf(stacks, extra),
      {
        onBlocks: () => {},
        onPlayer: () => {},
        onResult: (_a, r) => log.results.push(r),
        onFlags: (_f, _c, _t, texts) => log.says.push(...(texts ?? []).map(english)),
        onDeath: (cause) => log.deaths.push(cause),
        onTell: (codes) => log.tells.push(...codes),
      },
      undefined,
      undefined,
      sessionStoryOf(KIT_BODY, []),
    );
    const pass = (ms: number): void => {
      const end = log.now + ms;
      while (log.now < end) {
        log.now += 50;
        session.noteTime(log.now);
      }
    };
    const fire = (): void => {
      const [fx, fy, fz] = at('fire');
      session.submit({ kind: 'rest', x: fx, y: fy, z: fz });
    };
    return { session, log, pass, fire, world };
  }

  it('AC3.3: one heartwood heals to full in 15 s, spent once; the fixed fire stays', () => {
    const r = rig({ 0: stack(Item.HEARTWOOD, 2) }, { health: 3 });
    r.fire();
    r.fire();
    expect(r.log.results.map((x) => x.ok && x.fire)).toEqual(['fed', 'burning']);
    r.pass(STORY3_FIRE_HEAL_MS);
    expect(r.session.record.health).toBe(20);
    expect(r.session.record.slots[0]?.count).toBe(1);
    const [x, y, z] = at('fire');
    expect(r.session.record.respawn).toEqual([x, y, z]);
    // A bowl of a protected place: it cannot be broken.
    r.session.submit({ kind: 'startBreak', x, y, z });
    expect(r.log.results.at(-1)).toMatchObject({ ok: false, reason: 'protected' });
    expect(r.world.getBlock(x, y, z)).toBe(Block.CAMPFIRE);
    expect(r.world.verifyLight()).toBe(0);
  });

  it('AC3.3: a hit ends it; ten seconds later nothing more has come', () => {
    const r = rig({ 0: stack(Item.HEARTWOOD, 1) }, { health: 5 });
    r.fire();
    r.pass(5000);
    r.session.submit({ kind: 'hurt', cause: 'drown' });
    const after = r.session.record.health;
    expect(after).toBeLessThan(10);
    r.pass(10_000);
    expect(r.session.record.health).toBe(after);
  });

  it('says the hint at the first use with fuel carried, once in a world', () => {
    const none = rig({});
    none.fire();
    expect(none.log.tells).toEqual([]);
    const r = rig({ 0: stack(Block.TORCH, 1), 3: stack(Item.HEARTWOOD, 1) });
    r.fire();
    r.fire();
    expect(r.log.tells).toEqual(['fire.hint']);
    expect(r.log.says).toEqual([]);
    expect(r.session.record.slots[3]?.count).toBe(1);
    expect([...r.session.flags]).toContain(FIRE_HINT_FLAG);
  });

  it('a death costs the food and half the health; the listener hears both', () => {
    const r = rig({ 0: stack(COOKED, 2) }, { health: 20, xp: LEVELS[2] });
    r.pass(1000);
    r.session.submit({ kind: 'hurt', cause: 'fall', blocks: 40 });
    expect(r.log.deaths.length + r.log.results.filter((x) => x.ok && x.death).length).toBe(1);
    const death = r.log.results.at(-1);
    expect(death?.ok && death.death).toEqual({ cause: 'fall', foodLost: true });
    expect(r.session.record.health).toBe(12);
    expect(foodCount(r.session.record.slots)).toBe(0);
    expect(r.log.tells).toEqual(['food-lost-first', 'lesson.fall']);
    // Bound to the fire, without food, by damage of the session itself (a creature's hit).
    r.fire();
    r.pass(20_000);
    r.session.damage({ cause: 'creature', amount: 40 });
    expect(r.log.deaths).toEqual(['creature']);
    expect(r.log.tells.slice(2)).toEqual(['woke.plain', 'woke.fire']);
  });

  it('H1: the fire and the chest tell their words with the same codes as in a room', () => {
    const r = rig({ 0: stack(Item.HEARTWOOD, 5) }, { health: 3 });
    r.fire();
    r.fire();
    r.pass(STORY3_FIRE_HEAL_MS);
    r.fire();
    expect(r.log.tells).toEqual(['fire.fed', 'fire.hint', 'fire.burning', 'fire.full']);
  });
});
