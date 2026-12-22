// Trial 1c: full health by level, what a death costs and the fed fire, as pure functions.
import { describe, expect, it } from 'vitest';
import {
  HEALTH_CAP,
  HEALTH_MAX,
  RESPAWN_PROTECTION_MS,
  REGEN_DELAY_MS,
  STORY3_DEATH_HISTORY_MS,
  STORY3_DEATH_MIN_HEALTH,
  STORY3_FIRE_HEAL_MS,
} from '../game/config';
import { type PlayerRecord, createPlayerRecord } from '../actions/playerRecord';
import { Item } from '../items/items';
import { LEVELS } from '../progress/tables';
import { STORY3_RULES } from '../story/story3/rules';
import { Block } from '../world/blocks';
import { healthAt, noteHealth, wakingHealth } from './deathCost';
import { applyDamage, feedFire, heal, regenerate } from './health';
import { filledAtLevelUp, maxHealthOf } from './maxHealth';
import { FRESH_VITALS, type Vitals, shiftVitals } from './vitals';

const RULES = STORY3_RULES;
const xpOf = (level: number): number => LEVELS[level - 1];

function player(health: number, level = 1): PlayerRecord {
  return { ...createPlayerRecord('gathering'), xp: xpOf(level), health };
}

/** Health noted at the given times, in order. */
function history(...marks: readonly (readonly [atMs: number, health: number])[]): Vitals {
  return marks.reduce<Vitals>((v, [at, h]) => noteHealth(v, h, at, RULES), FRESH_VITALS);
}

describe('Trial 1c: full health by level', () => {
  it('is 20 without the rule, else 2 more a level, never above the cap of the save', () => {
    const levels = LEVELS.map((_, i) => i + 1);
    expect(levels.map((l) => maxHealthOf({ xp: xpOf(l) }))).toEqual(levels.map(() => HEALTH_MAX));
    expect(levels.slice(0, 7).map((l) => maxHealthOf({ xp: xpOf(l) }, RULES))).toEqual([
      20, 22, 24, 26, 28, 30, 32,
    ]);
    for (const l of levels) {
      expect(maxHealthOf({ xp: xpOf(l) }, RULES)).toBeLessThanOrEqual(HEALTH_CAP);
    }
  });

  it('is filled at a level-up of such a story only', () => {
    const before = player(3, 2);
    expect(filledAtLevelUp(before, { ...before, xp: xpOf(3) }, RULES).health).toBe(24);
    const same = { ...before, xp: before.xp + 1 };
    expect(filledAtLevelUp(before, same, RULES)).toBe(same);
    const adventure = { ...before, xp: xpOf(3) };
    expect(filledAtLevelUp(before, adventure)).toBe(adventure);
  });

  it('eating fills up to it', () => {
    expect(heal(player(19, 3), 8, RULES).health).toBe(24);
    expect(heal(player(19, 3), 8).health).toBe(20);
  });
});

describe('Trial 1c AC3.1: the health at waking', () => {
  it('is half of full or what it was 60 s before, the lower, at least 6', () => {
    const death = RULES.death;
    if (!death) throw new Error('no death rule');
    for (const level of [1, 2, 3, 4, 5, 6, 7]) {
      const max = maxHealthOf({ xp: xpOf(level) }, RULES);
      for (let before = 1; before <= max; before++) {
        const wakes = wakingHealth(max, before, death);
        const expected = before <= 6 ? 6 : before < max / 2 ? before : max / 2;
        expect(wakes, `level ${level}, ${before} before`).toBe(expected);
      }
    }
  });

  it.each([
    // health at death, 60 s before, level, waking
    [1, 20, 1, 10],
    [20, 20, 1, 10],
    [2, 9, 1, 9],
    [2, 6, 1, 6],
    [2, 3, 1, 6],
    [20, 1, 1, 6],
    [1, 24, 3, 12],
    [24, 11, 3, 11],
    [1, 32, 7, 16],
    [32, 15, 7, 15],
    [32, 1, 7, 6],
  ])(
    'dying at %i with %i a minute before at level %i wakes at %i',
    (last, before, level, wakes) => {
      const vitals = history([0, before], [50_000, last]);
      const out = applyDamage(
        player(last, level),
        vitals,
        { amount: 99, cause: 'fall' },
        60_000,
        RULES,
      );
      expect(out.died).toBe('fall');
      expect(out.record.health).toBe(wakes);
    },
  );

  it('a second death within the minute starts from the waking health, not from before it', () => {
    const first = applyDamage(
      player(2),
      history([0, 8], [59_000, 2]),
      { amount: 9, cause: 'fall' },
      60_000,
      RULES,
    );
    expect(first.record.health).toBe(8);
    const later = 60_000 + RESPAWN_PROTECTION_MS + 60_000;
    const second = applyDamage(
      first.record,
      first.vitals,
      { amount: 99, cause: 'fall' },
      later,
      RULES,
    );
    expect(second.died).toBe('fall');
    expect(second.record.health).toBe(8);
  });

  it('takes the food and nothing else, and says whether there was any', () => {
    const record = player(1);
    const slots = record.slots.slice();
    slots[0] = { item: Item.COOKED_MEAT, count: 3 };
    slots[4] = { item: Block.TORCH, count: 7 };
    slots[20] = { item: Item.RAW_MEAT, count: 2 };
    const fall = { amount: 9, cause: 'fall' } as const;
    const out = applyDamage({ ...record, slots }, FRESH_VITALS, fall, 0, RULES);
    expect(out.foodLost).toBe(true);
    expect(out.record.slots.filter(Boolean)).toEqual([{ item: Block.TORCH, count: 7 }]);
    expect(applyDamage(record, FRESH_VITALS, fall, 0, RULES).foodLost).toBeUndefined();
    // The adventure: full health, the food kept.
    const plain = applyDamage({ ...record, slots }, FRESH_VITALS, fall, 0);
    expect(plain.record.health).toBe(HEALTH_MAX);
    expect(plain.record.slots).toBe(slots);
    expect(plain.foodLost).toBeUndefined();
  });
});

describe('Trial 1c: the history of health', () => {
  it('answers with the health of a minute ago and stays short', () => {
    let v: Vitals = FRESH_VITALS;
    for (let t = 0; t <= 600; t++) v = noteHealth(v, 1 + (t % 20), t * 1000, RULES);
    expect(healthAt(v, 600_000 - STORY3_DEATH_HISTORY_MS, 0)).toBe(1 + (540 % 20));
    expect(v.past?.length).toBeLessThanOrEqual(62);
  });

  it('keeps nothing without the rule and the same object while nothing changes', () => {
    expect(noteHealth(FRESH_VITALS, 7, 0)).toBe(FRESH_VITALS);
    const v = history([0, 7]);
    expect(noteHealth(v, 7, 90_000, RULES)).toBe(v);
    expect(healthAt(v, 100_000, 0)).toBe(7);
  });

  it('moves with a pause', () => {
    const v = shiftVitals(history([0, 9], [30_000, 4]), 500_000);
    expect(healthAt(v, 510_000, 0)).toBe(9);
    expect(healthAt(v, 530_000, 0)).toBe(4);
  });

  it('never lets a death wake below the smallest health', () => {
    expect(STORY3_DEATH_MIN_HEALTH).toBe(6);
  });
});

describe('Trial 1c AC3.3: a fed fire', () => {
  /** Lets time pass in steps of a tick, from `from` to `to`. */
  function pass(record: PlayerRecord, vitals: Vitals, from: number, to: number) {
    let state = { record, vitals };
    for (let t = from; t <= to; t += 1000 / 60)
      state = regenerate(state.record, state.vitals, t, RULES);
    return regenerate(state.record, state.vitals, to, RULES);
  }

  it.each([
    [1, 1],
    [19, 1],
    [6, 3],
    [1, 7],
  ])('heals from %i at level %i to full within 15 s, evenly', (health, level) => {
    const hurt = player(health, level);
    const max = maxHealthOf(hurt, RULES);
    const vitals = feedFire(hurt, FRESH_VITALS, 1000, RULES);
    const half = pass(hurt, vitals, 1000, 1000 + STORY3_FIRE_HEAL_MS / 2);
    expect(half.record.health).toBe(health + Math.floor((max - health) / 2));
    const full = pass(half.record, half.vitals, 8500, 1000 + STORY3_FIRE_HEAL_MS);
    expect(full.record.health).toBe(max);
    expect(full.vitals.fed).toBeUndefined();
  });

  it('gives nothing more after a hit', () => {
    const vitals = feedFire(player(4), FRESH_VITALS, 0, RULES);
    const some = pass(player(4), vitals, 0, 5000);
    expect(some.record.health).toBe(9);
    const hit = applyDamage(
      some.record,
      some.vitals,
      { amount: 2, cause: 'creature' },
      5000,
      RULES,
    );
    expect(hit.record.health).toBe(7);
    expect(hit.vitals.fed).toBeUndefined();
    expect(pass(hit.record, hit.vitals, 5000, 15_000).record.health).toBe(7);
    // The slow regeneration of the story goes on later, as after any hit.
    const due = 5000 + REGEN_DELAY_MS + (RULES.regenIntervalMs ?? 0);
    expect(regenerate(hit.record, hit.vitals, due, RULES).record.health).toBe(8);
  });
});
