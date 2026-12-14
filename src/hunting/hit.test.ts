// The action `hit` and the attack rules (Phase 9C1 AC1.1, AC1.2).
import { describe, expect, it } from 'vitest';
import {
  ATTACK_COOLDOWN_SLACK_MS,
  MELEE_HAND,
  MELEE_REACH_TOLERANCE,
  MELEE_TOOL,
  HEALTH_MAX,
  HOTBAR_SLOTS,
  INVENTORY_SLOTS,
  PLAYER_EYE_HEIGHT,
  ROOM_HIT_SLACK_MS,
  STACK_SIZE,
} from '../game/config';
import { decodeAction } from '../actions/actions';
import { type ActionContext, type ActionResult, applyAction } from '../actions/apply';
import { type GameMode, type PlayerRecord, createPlayerRecord } from '../actions/playerRecord';
import { type SessionListener, LocalSession } from '../actions/Session';
import { SpeciesId } from '../creatures/species';
import { FRESH_VITALS, type Vitals } from '../health/vitals';
import { ITEMS, Item } from '../items/items';
import { eventsOf } from '../progress/events';
import { EMPTY_PROGRESS } from '../progress/progress';
import { flatSim } from '../testing/creatureWorlds';
import { Block } from '../world/blocks';
import { CreatureState } from '../creatures/brain';
import {
  type CreatureReader,
  type CreatureView,
  HUNT_DROPS,
  huntDropsOf,
  checkHit,
  damageOf,
  distanceToBox,
  hitLimitOf,
  meleeOf,
  tooEarly,
} from './attack';

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}

const pose = { x: 0.5, y: 10, z: 0.5 };
const HOP = 7;
const BUCK = 9;

function reader(views: Record<number, CreatureView>): CreatureReader {
  return { get: (id) => views[id] ?? null };
}

/** A Tufthop 2 blocks ahead (health 4) and a Bramblebuck 2 behind (health 10). */
function views(extra: Partial<CreatureView> = {}): Record<number, CreatureView> {
  return {
    [HOP]: { species: SpeciesId.TUFTHOP, x: 0.5, y: 10, z: 2.5, health: 4, dying: false, ...extra },
    [BUCK]: { species: SpeciesId.BRAMBLEBUCK, x: 0.5, y: 10, z: -1.5, health: 10, dying: false },
  };
}

function context(
  options: {
    mode?: GameMode;
    held?: number | null;
    record?: PlayerRecord;
    vitals?: Vitals;
    creatures?: CreatureReader | null;
  } = {},
): ActionContext {
  const mode = options.mode ?? 'gathering';
  let record = options.record ?? createPlayerRecord(mode);
  if (options.held !== undefined && options.held !== null) {
    const slots = record.slots.slice();
    slots[0] = { item: options.held, count: 1 };
    record = { ...record, slots, selectedSlot: 0 };
  }
  record = { ...record, breaking: { x: 0, y: 9, z: 0, startMs: 0 } };
  return deepFreeze({
    world: { getBlock: () => Block.AIR },
    mode,
    pose,
    record,
    players: [pose],
    progress: EMPTY_PROGRESS,
    vitals: options.vitals ?? FRESH_VITALS,
    creatures: options.creatures === null ? undefined : (options.creatures ?? reader(views())),
  });
}

function reason(result: ActionResult): string | null {
  return result.ok ? null : result.reason;
}

describe('the attack (Phase 9C1 AC1.1)', () => {
  it('damageOf: 1 for the hand, a block and a material, 2 for every tool, 5 for the spear', () => {
    expect(damageOf(null)).toBe(1);
    expect(damageOf(Block.STONE)).toBe(1);
    expect(damageOf(Item.STICK)).toBe(1);
    expect(damageOf(Item.RAW_MEAT)).toBe(1);
    expect(damageOf(9999)).toBe(1);
    const tools = ITEMS.filter((i) => i.tool);
    expect(tools.length).toBe(9);
    for (const tool of tools) expect(damageOf(tool.id), tool.name).toBe(2);
    expect(damageOf(Item.ANTLER_SPEAR)).toBe(5);
    // Phase 9E1 AC4.1: the swords.
    expect(damageOf(Item.STONE_SWORD)).toBe(6);
    expect(damageOf(Item.IRON_SWORD)).toBe(8);
  });

  it('HUNT_DROPS gives the table of section 1', () => {
    expect([...HUNT_DROPS.entries()]).toEqual([
      [
        SpeciesId.TUFTHOP,
        [
          { item: Item.RAW_MEAT, count: 1 },
          { item: Item.TUFT, count: 4 },
        ],
      ],
      [
        SpeciesId.BRAMBLEBUCK,
        [
          { item: Item.RAW_MEAT, count: 3 },
          { item: Item.ANTLER, count: 1 },
        ],
      ],
      [SpeciesId.SNARLSTUMP, [{ item: Item.HEARTWOOD, count: 1 }]],
      [SpeciesId.CRAGKEEPER, [{ item: Item.SALVE_MOSS, count: 1 }]],
    ]);
  });

  it('Phase 9E1 AC4.1: a Cragkeeper drops 1 salve moss at tier 1 and 2 at tier 2', () => {
    expect(huntDropsOf(SpeciesId.CRAGKEEPER, 1)).toEqual([{ item: Item.SALVE_MOSS, count: 1 }]);
    expect(huntDropsOf(SpeciesId.CRAGKEEPER, 2)).toEqual([{ item: Item.SALVE_MOSS, count: 2 }]);
  });

  it('Phase 9D1 AC4.1: a Snarlstump drops 1 heartwood at tier 1 and 2 at tier 2; animals ignore the tier', () => {
    expect(huntDropsOf(SpeciesId.SNARLSTUMP)).toEqual([{ item: Item.HEARTWOOD, count: 1 }]);
    expect(huntDropsOf(SpeciesId.SNARLSTUMP, 1)).toEqual([{ item: Item.HEARTWOOD, count: 1 }]);
    expect(huntDropsOf(SpeciesId.SNARLSTUMP, 2)).toEqual([{ item: Item.HEARTWOOD, count: 2 }]);
    expect(huntDropsOf(SpeciesId.BRAMBLEBUCK, 2)).toEqual(huntDropsOf(SpeciesId.BRAMBLEBUCK));
    expect(huntDropsOf(99, 2)).toEqual([]);
  });

  it('checkHit refuses beyond the limit and before the ready time minus the slack', () => {
    const box = { x: 0.5, y: 0, z: 0.5, width: 0.6, height: 0.6 };
    const eye = { x: 0.5, y: 0.3, z: 0.5 };
    expect(distanceToBox(0.5, 0.3, 0.5, box)).toBe(0);
    const limit = 3.5;
    expect(checkHit({ ...eye, z: 0.8 + limit - 0.01 }, box, limit, -Infinity, 0)).toBeNull();
    expect(checkHit({ ...eye, z: 0.8 + limit + 0.01 }, box, limit, -Infinity, 0)).toBe('reach');
    const ready = 1650;
    expect(checkHit(eye, box, limit, ready, ready - ATTACK_COOLDOWN_SLACK_MS - 1)).toBe('early');
    expect(checkHit(eye, box, limit, ready, ready - ATTACK_COOLDOWN_SLACK_MS)).toBeNull();
    // Reach is checked first.
    expect(checkHit({ ...eye, z: 20 }, box, limit, ready, 0)).toBe('reach');
  });

  it('Balance 1 AC1.1: melee values per item, from the table and the two defaults', () => {
    expect(meleeOf(null)).toEqual(MELEE_HAND);
    expect(meleeOf(Block.STONE)).toEqual(MELEE_HAND);
    expect(meleeOf(Item.COOKED_MEAT)).toEqual(MELEE_HAND);
    expect(meleeOf(Item.STONE_PICKAXE)).toEqual(MELEE_TOOL);
    expect(MELEE_HAND).toEqual({ damage: 1, cooldownMs: 400, reach: 2.5 });
    expect(MELEE_TOOL).toEqual({ damage: 2, cooldownMs: 500, reach: 2.5 });
    expect(meleeOf(Item.ANTLER_SPEAR)).toEqual({ damage: 5, cooldownMs: 700, reach: 3.5 });
    expect(meleeOf(Item.STONE_SWORD)).toEqual({ damage: 6, cooldownMs: 650, reach: 3 });
    expect(meleeOf(Item.IRON_SWORD)).toEqual({ damage: 8, cooldownMs: 650, reach: 3 });
    expect(hitLimitOf(Item.ANTLER_SPEAR)).toBe(3.5 + MELEE_REACH_TOLERANCE);
    // Damage per second rises from the hand over tools and the spear to the swords.
    const dps = [null, Item.STONE_PICKAXE, Item.ANTLER_SPEAR, Item.STONE_SWORD, Item.IRON_SWORD]
      .map((i) => meleeOf(i))
      .map((m) => m.damage / m.cooldownMs);
    for (let i = 1; i < dps.length; i++) expect(dps[i]).toBeGreaterThan(dps[i - 1]);
  });
});

describe('the cooldown slack (Balance 1b)', () => {
  it("Balance 1b AC2.2: tooEarly uses the session's slack, or a reader's (a room guest's)", () => {
    expect(tooEarly(1000, 1000 - ATTACK_COOLDOWN_SLACK_MS)).toBe(false);
    expect(tooEarly(1000, 1000 - ATTACK_COOLDOWN_SLACK_MS - 1)).toBe(true);
    expect(tooEarly(1000, 1000 - ROOM_HIT_SLACK_MS, ROOM_HIT_SLACK_MS)).toBe(false);
    expect(tooEarly(1000, 1000 - ROOM_HIT_SLACK_MS - 1, ROOM_HIT_SLACK_MS)).toBe(true);
    // Shorter than every item's cooldown: a guest never gains a whole hit.
    for (const item of [null, Item.STONE_PICKAXE, Item.ANTLER_SPEAR, Item.IRON_SWORD]) {
      expect(ROOM_HIT_SLACK_MS).toBeLessThan(meleeOf(item).cooldownMs);
    }
  });
});

describe('the action hit (Phase 9C1 AC1.2)', () => {
  it('decodes ids below 2^53 and nothing else', () => {
    for (const creature of [0, 7, 2 ** 49 + 3, Number.MAX_SAFE_INTEGER]) {
      expect(decodeAction({ kind: 'hit', creature })).toEqual({
        ok: true,
        action: { kind: 'hit', creature },
      });
    }
    for (const junk of [
      { kind: 'hit' },
      { kind: 'hit', creature: -1 },
      { kind: 'hit', creature: 1.5 },
      { kind: 'hit', creature: 2 ** 53 },
      { kind: 'hit', creature: '7' },
      { kind: 'hit', creature: null },
      { kind: 'hit', creature: 7, damage: 99 },
    ]) {
      expect(decodeAction(junk).ok, JSON.stringify(junk)).toBe(false);
    }
  });

  it('refuses gone, reach and early in that order', () => {
    expect(
      reason(applyAction(context({ creatures: null }), { kind: 'hit', creature: HOP }, 0)),
    ).toBe('gone');
    expect(reason(applyAction(context(), { kind: 'hit', creature: 12345 }, 0))).toBe('gone');
    const dying = reader(views({ dying: true }));
    expect(
      reason(applyAction(context({ creatures: dying }), { kind: 'hit', creature: HOP }, 0)),
    ).toBe('gone');
    const far = reader(views({ z: 0.5 + 0.3 + MELEE_HAND.reach + MELEE_REACH_TOLERANCE + 0.5 }));
    expect(
      reason(applyAction(context({ creatures: far }), { kind: 'hit', creature: HOP }, 0)),
    ).toBe('reach');
    const vitals = { ...FRESH_VITALS, hitReadyMs: 1400 };
    const gap = 1400 - ATTACK_COOLDOWN_SLACK_MS;
    expect(reason(applyAction(context({ vitals }), { kind: 'hit', creature: HOP }, gap - 1))).toBe(
      'early',
    );
    expect(
      reason(applyAction(context({ vitals }), { kind: 'hit', creature: HOP }, gap)),
    ).toBeNull();
  });

  it("Balance 1 AC1.1: reach is the held item's plus 0.5, for every item kind", () => {
    // The Tufthop's box (width 0.6) with the eye level with it, straight ahead on z.
    for (const held of [null, Item.STONE_PICKAXE, Item.ANTLER_SPEAR, Item.STONE_SWORD]) {
      const limit = meleeOf(held).reach + MELEE_REACH_TOLERANCE;
      const at = (gap: number) =>
        reader(views({ z: 0.5 + 0.3 + gap, y: 10 + PLAYER_EYE_HEIGHT - 0.1 }));
      const inside = context({ held, creatures: at(limit - 0.01) });
      const outside = context({ held, creatures: at(limit + 0.01) });
      expect(reason(applyAction(inside, { kind: 'hit', creature: HOP }, 0)), `${held}`).toBeNull();
      expect(reason(applyAction(outside, { kind: 'hit', creature: HOP }, 0)), `${held}`).toBe(
        'reach',
      );
    }
  });

  it('Balance 1 AC1.1: the ready time follows the item that made the last hit', () => {
    const slow = applyAction(
      context({ held: Item.ANTLER_SPEAR }),
      { kind: 'hit', creature: HOP },
      0,
    );
    if (!slow.ok) throw new Error('refused');
    expect(slow.vitals?.hitReadyMs).toBe(700);
    // Switching to the hand (cooldown 400) after the spear's hit gains nothing.
    const vitals = slow.vitals ?? FRESH_VITALS;
    const hand = (t: number) =>
      reason(applyAction(context({ vitals }), { kind: 'hit', creature: HOP }, t));
    expect(hand(400)).toBe('early');
    expect(hand(700 - ATTACK_COOLDOWN_SLACK_MS - 1)).toBe('early');
    expect(hand(700 - ATTACK_COOLDOWN_SLACK_MS)).toBeNull();
  });

  it('Adventure: the held item decides the damage; a hit clears the break and notes the time', () => {
    const result = applyAction(context(), { kind: 'hit', creature: HOP }, 500);
    if (!result.ok) throw new Error('refused');
    expect(result.creature).toEqual({
      id: HOP,
      damage: 1,
      killed: false,
      health: 3,
      fromX: 0.5,
      fromZ: 0.5,
    });
    expect(result.player?.breaking).toBeNull();
    expect(result.player?.slots).toEqual(context().record.slots);
    expect(result.vitals?.hitReadyMs).toBe(500 + MELEE_HAND.cooldownMs);
    expect(result.notices).toEqual([]);
    const pick = applyAction(
      context({ held: Item.STONE_PICKAXE }),
      { kind: 'hit', creature: BUCK },
      0,
    );
    expect(pick.ok && pick.creature?.damage).toBe(2);
    const spear = applyAction(
      context({ held: Item.ANTLER_SPEAR }),
      { kind: 'hit', creature: BUCK },
      0,
    );
    expect(spear.ok && [spear.creature?.damage, spear.creature?.killed]).toEqual([5, false]);
  });

  it('a kill puts the drops into the inventory with notices and gives the hunt event; no event otherwise', () => {
    const ctx = context({ held: Item.ANTLER_SPEAR });
    const action = { kind: 'hit', creature: HOP } as const;
    const result = applyAction(ctx, action, 0);
    if (!result.ok) throw new Error('refused');
    expect(result.creature?.killed).toBe(true);
    expect(result.notices).toEqual([
      { item: Item.RAW_MEAT, count: 1 },
      { item: Item.TUFT, count: 4 },
    ]);
    expect(result.player?.slots.slice(0, 3)).toEqual([
      { item: Item.ANTLER_SPEAR, count: 1 },
      { item: Item.RAW_MEAT, count: 1 },
      { item: Item.TUFT, count: 4 },
    ]);
    expect(result.lost).toBeUndefined();
    expect(eventsOf(action, result, ctx)).toEqual([{ kind: 'hunt', species: SpeciesId.TUFTHOP }]);
    // A hit that does not kill counts for nothing.
    const weak = context();
    expect(eventsOf(action, applyAction(weak, action, 0), weak)).toEqual([]);
  });

  it('Creative: every hit kills, nothing drops, no event, the record is unchanged', () => {
    const ctx = context({ mode: 'creative' });
    const action = { kind: 'hit', creature: BUCK } as const;
    const result = applyAction(ctx, action, 0);
    if (!result.ok) throw new Error('refused');
    expect(result.creature).toEqual({
      id: BUCK,
      damage: 10,
      killed: true,
      health: 0,
      fromX: 0.5,
      fromZ: 0.5,
    });
    expect(result.player).toBeNull();
    expect(result.notices).toEqual([]);
    expect(eventsOf(action, result, ctx)).toEqual([]);
  });

  it('a full inventory keeps what fits, sets lost and still kills', () => {
    const full = createPlayerRecord('gathering');
    const slots: PlayerRecord['slots'][number][] = full.slots.map((_, i) =>
      i === 0
        ? { item: Item.ANTLER_SPEAR as number, count: 1 }
        : { item: Block.DIRT as number, count: STACK_SIZE },
    );
    // One slot of raw meat with room for one more: the meat fits, the tufts do not.
    slots[5] = { item: Item.RAW_MEAT, count: STACK_SIZE - 1 };
    const ctx = context({ record: { ...full, slots, selectedSlot: 0 } });
    const result = applyAction(ctx, { kind: 'hit', creature: HOP }, 0);
    if (!result.ok) throw new Error('refused');
    expect(result.creature?.killed).toBe(true);
    expect(result.lost).toBe(true);
    expect(result.notices).toEqual([{ item: Item.RAW_MEAT, count: 1 }]);
    expect(result.player?.slots[5]).toEqual({ item: Item.RAW_MEAT, count: STACK_SIZE });
    expect(slots.length).toBe(INVENTORY_SLOTS);
  });

  it('never mutates its inputs (the context is frozen)', () => {
    for (const mode of ['gathering', 'creative'] as const) {
      for (const held of [null, Item.ANTLER_SPEAR]) {
        const ctx = context({ mode, held });
        for (const creature of [HOP, BUCK, 99]) applyAction(ctx, { kind: 'hit', creature }, 0);
      }
    }
    expect(HOTBAR_SLOTS).toBe(9);
  });
});

describe('hit in LocalSession (Phase 9C1 AC1.2)', () => {
  it('hands an accepted hit to the sim: health, the kill, the drops and the book event', () => {
    const G = 40;
    const { sim, view, world } = flatSim(G, 3);
    sim.spawnCamp(SpeciesId.TUFTHOP, 2, 0, 1);
    sim.step(50, [{ x: 0.5, y: G, z: 0.5 }], view);
    sim.step(100, [{ x: 0.5, y: G, z: 0.5 }], view);
    const c = sim.creatures[0];
    // Put it beside the player.
    c.x = 0.5;
    c.z = 2.5;
    c.y = G;
    let now = 0;
    let record: PlayerRecord = createPlayerRecord('gathering');
    const results: ActionResult[] = [];
    const listener: SessionListener = {
      onBlocks: () => {},
      onPlayer: (r) => {
        record = r;
      },
      onResult: (_a, r) => results.push(r),
    };
    const session = new LocalSession(
      {
        world,
        mode: 'gathering',
        pose: () => ({ x: 0.5, y: G, z: 0.5 }),
        nowMs: () => now,
        creatures: () => sim,
      },
      record,
      listener,
    );
    for (let i = 0; i < 4; i++) {
      now += MELEE_HAND.cooldownMs;
      session.submit({ kind: 'hit', creature: c.id });
    }
    expect(results.map(reason)).toEqual([null, null, null, null]);
    expect(c.state).toBe(CreatureState.DYING);
    expect(record.slots.filter((s) => s !== null)).toEqual([
      { item: Item.RAW_MEAT, count: 1 },
      { item: Item.TUFT, count: 4 },
    ]);
    // A fifth hit meets a dying creature; one too early is refused before it.
    session.submit({ kind: 'hit', creature: c.id });
    expect(reason(results[4])).toBe('gone');
    expect(record.health).toBe(HEALTH_MAX);
    expect(PLAYER_EYE_HEIGHT).toBeGreaterThan(1);
  });

  it("Polish 3 AC4.1: the result's health equals the sim's after applyHit (hit and kill, both tiers)", () => {
    for (const [species, tier] of [
      [SpeciesId.SNARLSTUMP, 1],
      [SpeciesId.SNARLSTUMP, 2],
      [SpeciesId.TUFTHOP, 1],
    ] as const) {
      const G = 40;
      const { sim, view, world } = flatSim(G, 3);
      sim.spawnCamp(species, 2, 0, 1, tier);
      sim.step(50, [{ x: 0.5, y: G, z: 0.5 }], view);
      const c = sim.creatures[0];
      c.x = 0.5;
      c.z = 2.5;
      c.y = G;
      let now = 0;
      const slots = createPlayerRecord('gathering').slots.slice();
      slots[0] = { item: Item.STONE_SWORD, count: 1 };
      const record: PlayerRecord = { ...createPlayerRecord('gathering'), slots, selectedSlot: 0 };
      const results: ActionResult[] = [];
      const session = new LocalSession(
        {
          world,
          mode: 'gathering',
          pose: () => ({ x: 0.5, y: G, z: 0.5 }),
          nowMs: () => now,
          creatures: () => sim,
        },
        record,
        { onBlocks: () => {}, onPlayer: () => {}, onResult: (_a, r) => results.push(r) },
      );
      let killed = false;
      for (let i = 0; i < 20 && !killed; i++) {
        now += 5000;
        session.submit({ kind: 'hit', creature: c.id });
        const r = results.at(-1);
        if (!r?.ok || !r.creature) throw new Error(`hit ${i} refused`);
        expect(r.creature.health, `${species}/${tier} hit ${i}`).toBe(c.health);
        killed = r.creature.killed;
      }
      expect(killed).toBe(true);
      const last = results.at(-1);
      expect(last?.ok && last.creature?.health).toBe(0);
      expect(c.state).toBe(CreatureState.DYING);
    }
  });

  it('a session without creatures refuses every hit gone (a room whose host has no animals)', () => {
    const results: ActionResult[] = [];
    const session = new LocalSession(
      {
        world: { getBlock: () => 0, setBlock: () => true },
        mode: 'gathering',
        pose: () => pose,
        nowMs: () => 0,
      },
      createPlayerRecord('gathering'),
      { onBlocks: () => {}, onPlayer: () => {}, onResult: (_a, r) => results.push(r) },
    );
    session.submit({ kind: 'hit', creature: 8 });
    expect(results.map(reason)).toEqual(['gone']);
  });
});
