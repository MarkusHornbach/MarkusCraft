// The health model: the fall table, damage, death and regeneration (Phase 9B1 AC1.1, AC1.3).
import { describe, expect, it } from 'vitest';
import { type PlayerRecord, createPlayerRecord } from '../actions/playerRecord';
import {
  DEATH_OVERLAY_MS,
  HEALTH_MAX,
  REGEN_DELAY_MS,
  REGEN_INTERVAL_MS,
  RESPAWN_PROTECTION_MS,
} from '../game/config';
import {
  applyDamage,
  deathText,
  fallDamage,
  isDamageCause,
  regenerate,
  roomDeathText,
} from './health';
import { FRESH_VITALS, type Vitals } from './vitals';

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}

function record(health: number = HEALTH_MAX): PlayerRecord {
  return deepFreeze({
    ...createPlayerRecord('gathering'),
    slots: createPlayerRecord('gathering').slots.map((s, i) =>
      i === 3 ? { item: 2, count: 5 } : s,
    ),
    xp: 40,
    found: [16],
    track: 3,
    health,
    breaking: { x: 1, y: 2, z: 3, startMs: 10 },
  });
}

describe('fallDamage (Phase 9B1 AC1.1)', () => {
  it('Phase 9B1 AC1.1: drops up to 4.999 are free, 5 takes 1, 24 takes 20', () => {
    for (const blocks of [0, 1, 2.5, 4, 4.999]) expect(fallDamage(blocks), String(blocks)).toBe(0);
    expect(fallDamage(5)).toBe(1);
    expect(fallDamage(4.9999999)).toBe(1);
    expect(fallDamage(5.999)).toBe(1);
    expect(fallDamage(6)).toBe(2);
    expect(fallDamage(10)).toBe(6);
    expect(fallDamage(24)).toBe(20);
    expect(fallDamage(30)).toBe(26);
  });
});

describe('applyDamage (Phase 9B1 AC1.1)', () => {
  it('Phase 9B1 AC1.1: takes points, never mutates, clears the break, sets the timers', () => {
    const before = record();
    const vitals = deepFreeze({ ...FRESH_VITALS });
    const out = applyDamage(before, vitals, { cause: 'fall', amount: 6 }, 1000);
    expect(out.died).toBeNull();
    expect(out.record.health).toBe(14);
    expect(out.record.breaking).toBeNull();
    expect({ ...out.record, health: 20, breaking: before.breaking }).toEqual(before);
    expect(out.vitals.lastDamageMs).toBe(1000);
    expect(out.vitals.regenDueMs).toBe(1000 + REGEN_DELAY_MS + REGEN_INTERVAL_MS);
    expect(before.health).toBe(20);
  });

  it('Phase 9B1 AC1.1: inside the protection or with 0 points nothing changes', () => {
    const before = record(10);
    const vitals: Vitals = deepFreeze({ ...FRESH_VITALS, protectedUntilMs: 5000 });
    const inside = applyDamage(before, vitals, { cause: 'drown', amount: 2 }, 4999);
    expect(inside.record).toBe(before);
    expect(inside.vitals).toBe(vitals);
    expect(inside.died).toBeNull();
    const zero = applyDamage(before, FRESH_VITALS, { cause: 'fall', amount: 0 }, 9000);
    expect(zero.record).toBe(before);
    expect(applyDamage(before, vitals, { cause: 'drown', amount: 2 }, 5000).record.health).toBe(8);
  });

  it('Phase 9B1 AC1.1: a death refills the record, keeps every other field and names the cause', () => {
    const before = record(3);
    for (const amount of [3, 4, 50]) {
      const out = applyDamage(before, FRESH_VITALS, { cause: 'void', amount }, 7000);
      expect(out.died).toBe('void');
      expect(out.record.health).toBe(HEALTH_MAX);
      expect({ ...out.record, breaking: before.breaking, health: 3 }).toEqual(before);
      expect(out.vitals.protectedUntilMs).toBe(7000 + DEATH_OVERLAY_MS + RESPAWN_PROTECTION_MS);
      // The late drowning tick of the overlay is ignored.
      const late = applyDamage(out.record, out.vitals, { cause: 'drown', amount: 2 }, 8000);
      expect(late.record).toBe(out.record);
    }
  });
});

describe('regenerate (Phase 9B1 AC1.1)', () => {
  it('Phase 9B1 AC1.1: nothing before the delay, one point per interval after it, at most full', () => {
    const hit = applyDamage(record(), FRESH_VITALS, { cause: 'fall', amount: 6 }, 0);
    let { record: r, vitals: v } = hit;
    const at = (ms: number) => {
      const next = regenerate(r, v, ms);
      r = next.record;
      v = next.vitals;
      return r.health;
    };
    expect(at(REGEN_DELAY_MS)).toBe(14);
    expect(at(REGEN_DELAY_MS + REGEN_INTERVAL_MS - 1)).toBe(14);
    expect(at(REGEN_DELAY_MS + REGEN_INTERVAL_MS)).toBe(15);
    expect(at(REGEN_DELAY_MS + 2 * REGEN_INTERVAL_MS - 1)).toBe(15);
    expect(at(REGEN_DELAY_MS + 2 * REGEN_INTERVAL_MS)).toBe(16);
    // The break in progress is not touched by regeneration.
    expect(at(REGEN_DELAY_MS + 6 * REGEN_INTERVAL_MS)).toBe(20);
    expect(at(1e9)).toBe(20);
  });

  it('Phase 9B1 AC1.1: at full health it returns the same objects', () => {
    const r = record();
    const v = FRESH_VITALS;
    const out = regenerate(r, v, 123_456);
    expect(out.record).toBe(r);
    expect(out.vitals).toBe(v);
  });

  it('a loaded player below full starts its timer on the first call', () => {
    const r = record(18);
    const first = regenerate(r, FRESH_VITALS, 50_000);
    expect(first.record).toBe(r);
    expect(first.vitals.regenDueMs).toBe(50_000 + REGEN_INTERVAL_MS);
    expect(regenerate(r, first.vitals, 50_000 + REGEN_INTERVAL_MS).record.health).toBe(19);
  });

  it('from 1 point to full takes 5 + 19 × 2 s', () => {
    const hit = applyDamage(record(20), FRESH_VITALS, { cause: 'fall', amount: 19 }, 0);
    const end = REGEN_DELAY_MS + 19 * REGEN_INTERVAL_MS;
    expect(regenerate(hit.record, hit.vitals, end - 1).record.health).toBe(19);
    expect(regenerate(hit.record, hit.vitals, end).record.health).toBe(20);
  });
});

describe('causes (Phase 9B1 AC1.3)', () => {
  it('Phase 9B1 AC1.3: texts, and an unknown cause is no cause', () => {
    expect(deathText('fall')).toBe('You fell too far');
    expect(deathText('drown')).toBe('You ran out of air');
    expect(deathText('void')).toBe('You fell out of the world');
    expect(roomDeathText('Anna', 'fall')).toBe('Anna fell too far');
    expect(roomDeathText('Anna', 'monster')).toBe('Anna died');
    for (const junk of ['monster', '', 'FALL', 3, null, undefined, {}]) {
      expect(isDamageCause(junk)).toBe(false);
    }
    expect(isDamageCause('drown')).toBe(true);
  });

  it('Phase 9D1 AC3.1: the creature cause reads "You lost a fight", "Anna lost a fight"', () => {
    expect(isDamageCause('creature')).toBe(true);
    expect(deathText('creature')).toBe('You lost a fight');
    expect(roomDeathText('Anna', 'creature')).toBe('Anna lost a fight');
  });
});
