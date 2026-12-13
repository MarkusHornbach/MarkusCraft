// The fight policy's decisions (Balance 1a, plan 6.7).
import { describe, expect, it } from 'vitest';
import { MELEE_HAND, STONE_SWORD_MELEE } from '../game/config';
import { CreatureState } from '../creatures/brain';
import {
  DODGE_GAP,
  type FightStyle,
  type FightView,
  type FoeView,
  botStyle,
  decide,
  freshMemory,
  KITE_RADIUS,
  gapTo,
} from './policy';

const ATTENTIVE: FightStyle = {
  kind: 'attentive',
  reactionMs: 300,
  eats: true,
  retreats: true,
  retreatBelow: 12,
  eatBelow: 14,
};
const CARELESS: FightStyle = { ...ATTENTIVE, kind: 'careless' };
const KITER: FightStyle = { ...ATTENTIVE, kind: 'kiter' };

/** A Snarlstump-sized foe `gap` east of the player's box. */
function foe(gap: number, state: number = CreatureState.CHASE, extra: Partial<FoeView> = {}) {
  const width = 0.9;
  return {
    id: 7,
    x: 0.5 + (width + 0.6) / 2 + gap,
    y: 40,
    z: 0.5,
    width,
    height: 1.4,
    state,
    yaw: -Math.PI / 2,
    seenMs: 1000,
    fighting: true,
    ...extra,
  };
}

function view(foes: FoeView[], extra: Partial<FightView> = {}): FightView {
  return {
    x: 0.5,
    y: 40,
    z: 0.5,
    hp: 20,
    melee: STONE_SWORD_MELEE,
    hitReadyMs: 0,
    nowMs: 1000,
    foodSlot: 1,
    foes,
    ...extra,
  };
}

describe('the fight policy (Balance 1a plan 6.7)', () => {
  it('gapTo is the horizontal gap between the boxes', () => {
    expect(gapTo(view([]), foe(1.25))).toBeCloseTo(1.25, 9);
    expect(gapTo(view([]), foe(0))).toBe(0);
  });

  it('attentive: hits in reach when ready, waits for the cooldown, closes in from afar', () => {
    const m = freshMemory();
    expect(decide(view([foe(1)]), ATTENTIVE, m)).toEqual({ kind: 'hit', id: 7 });
    expect(decide(view([foe(1)], { hitReadyMs: 1200 }), ATTENTIVE, m)).toEqual({ kind: 'wait' });
    expect(decide(view([foe(6)]), ATTENTIVE, m).kind).toBe('moveTo');
    // The hand reaches less far than the sword.
    expect(decide(view([foe(2.4)]), ATTENTIVE, m).kind).toBe('hit');
    expect(decide(view([foe(2.4)], { melee: MELEE_HAND }), ATTENTIVE, m).kind).toBe('moveTo');
  });

  it('attentive: steps away from a wind-up within the dodge gap only after its reaction time', () => {
    const m = freshMemory();
    const early = foe(1, CreatureState.WINDUP, { seenMs: 200 });
    const seen = foe(1, CreatureState.WINDUP, { seenMs: 300 });
    expect(decide(view([early]), ATTENTIVE, m).kind).not.toBe('moveAway');
    expect(decide(view([seen]), ATTENTIVE, m)).toEqual({ kind: 'moveAway', x: seen.x, z: seen.z });
    const far = foe(DODGE_GAP + 0.1, CreatureState.WINDUP);
    expect(decide(view([far]), ATTENTIVE, m).kind).not.toBe('moveAway');
  });

  it('attentive: a dodge steps away from every near foe, the wind-up counted twice', () => {
    const m = freshMemory();
    const seen = foe(1, CreatureState.WINDUP, { seenMs: 300 });
    const mate = { ...foe(1, CreatureState.RECOVER), id: 8, x: 0.5, z: seen.x };
    const move = decide(view([seen, mate]), ATTENTIVE, m);
    expect(move).toEqual({
      kind: 'moveAway',
      x: (2 * seen.x + mate.x) / 3,
      z: (2 * seen.z + mate.z) / 3,
    });
  });

  it('attentive: side-steps a telegraph across its facing, towards more free cells', () => {
    const m = freshMemory();
    // The foe east faces west (yaw −π/2): a side-step goes north or south.
    const t = foe(3, CreatureState.TELEGRAPH);
    const step = decide(view([t]), ATTENTIVE, m);
    expect(step.kind).toBe('sideStep');
    if (step.kind !== 'sideStep') return;
    expect(Math.abs(step.dx)).toBeLessThan(1e-9);
    expect(Math.abs(step.dz)).toBeCloseTo(1, 9);
    const north = decide(view([t], { freeSide: (s) => (s === 1 ? 0 : 3) }), ATTENTIVE, m);
    const south = decide(view([t], { freeSide: (s) => (s === 1 ? 3 : 0) }), ATTENTIVE, m);
    if (north.kind !== 'sideStep' || south.kind !== 'sideStep') throw new Error('no step');
    expect(Math.sign(north.dz)).toBe(-Math.sign(south.dz));
  });

  it('attentive: eats below its threshold, backing off from a near wind-up first; retreats without food', () => {
    const m = freshMemory();
    expect(decide(view([foe(4)], { hp: 13 }), ATTENTIVE, m)).toEqual({ kind: 'eat', slot: 1 });
    expect(decide(view([foe(4)], { hp: 14 }), ATTENTIVE, m).kind).not.toBe('eat');
    const windup = foe(1, CreatureState.WINDUP, { seenMs: 0 });
    // It backs off from the wind-up to make room to eat (Balance 1a).
    expect(decide(view([windup], { hp: 13 }), ATTENTIVE, m).kind).toBe('moveAway');
    expect(decide(view([foe(4)], { hp: 11, foodSlot: -1 }), ATTENTIVE, m).kind).toBe('retreat');
    const noRetreat = { ...ATTENTIVE, retreats: false };
    expect(decide(view([foe(4)], { hp: 11, foodSlot: -1 }), noRetreat, m).kind).toBe('moveTo');
  });

  it('attentive: targets the nearest foe that is not winding up', () => {
    const m = freshMemory();
    const windup = { ...foe(0.5, CreatureState.WINDUP, { seenMs: 0 }), id: 1 };
    const other = { ...foe(1), id: 2, z: 0.5 - 0.2 };
    expect(decide(view([windup, other]), ATTENTIVE, m)).toEqual({ kind: 'hit', id: 2 });
  });

  it('careless: never dodges or eats, walks in and hits', () => {
    const m = freshMemory();
    const seen = foe(1, CreatureState.WINDUP);
    expect(decide(view([seen], { hp: 3 }), CARELESS, m)).toEqual({ kind: 'hit', id: 7 });
    expect(decide(view([foe(6)], { hp: 3 }), CARELESS, m).kind).toBe('moveTo');
  });

  it('kiter: hits, walks away until its reach plus one, then waits for the foe', () => {
    const m = freshMemory();
    expect(decide(view([foe(1)]), KITER, m)).toEqual({ kind: 'hit', id: 7 });
    expect(m.kiting).toBe(true);
    // Straight away from the foe (it stands at +x) while near its anchor.
    const away = decide(view([foe(1)], { hitReadyMs: 2000 }), KITER, m);
    expect(away.kind).toBe('moveTo');
    if (away.kind === 'moveTo') expect(away.x).toBeLessThan(0.5 - 3);
    // Beyond KITE_RADIUS from the anchor the retreat bends along the circle round it.
    const far = view([{ ...foe(1), x: 0.5 + KITE_RADIUS + 2, z: 0.5 }], {
      x: 0.5 + KITE_RADIUS + 0.5,
      hitReadyMs: 2000,
    });
    const bent = decide(far, KITER, m);
    expect(bent.kind).toBe('moveTo');
    if (bent.kind === 'moveTo') expect(Math.abs(bent.z - 0.5)).toBeGreaterThan(1);
    expect(decide(view([foe(STONE_SWORD_MELEE.reach + 1.1)]), KITER, m)).toEqual({
      kind: 'wait',
    });
    expect(m.kiting).toBe(false);
    // A calm camp is walked up to.
    expect(decide(view([foe(8, CreatureState.IDLE, { fighting: false })]), KITER, m).kind).toBe(
      'moveTo',
    );
  });

  it("the bot's style is attentive with food and retreat", () => {
    expect(botStyle(300, 12)).toMatchObject({ kind: 'attentive', reactionMs: 300, eats: true });
  });
});
