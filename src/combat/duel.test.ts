// The duel simulator: determinism and the readout (Balance 1a AC1.6, plan 6.8).
import { describe, expect, it } from 'vitest';
import { HEALTH_MAX } from '../game/config';
import { Item } from '../items/items';
import { BAND_ROWS, ORDER_ROWS, inBand, kitingHolds, orderHolds, rowFailures } from './bands';
import {
  type DuelResult,
  type DuelSpec,
  duelVariation,
  quantile,
  readout,
  runDuel,
  runRow,
} from './duel';

const SNARL: DuelSpec = {
  foe: 'snarl',
  tier: 1,
  count: 'camp',
  weapon: Item.STONE_SWORD,
  style: 'attentive',
  food: 0,
};

function result(extra: Partial<DuelResult>): DuelResult {
  return {
    won: true,
    died: false,
    timedOut: false,
    foes: 2,
    fightMs: 4000,
    lowest: HEALTH_MAX,
    hits: 4,
    refused: 0,
    slamsTaken: 0,
    slamsDodged: 0,
    lungesTaken: 0,
    lungesDodged: 0,
    eats: 0,
    campPulls: 0,
    ...extra,
  };
}

describe('the duel simulator (Balance 1a plan 6.8)', () => {
  it('the same seed gives the same duels; another seed other variation', () => {
    expect(runRow(SNARL, 7, 6)).toEqual(runRow(SNARL, 7, 6));
    const crag: DuelSpec = { ...SNARL, foe: 'crag', count: 1, weapon: Item.IRON_SWORD };
    expect(runDuel(crag, 7, 2)).toEqual(runDuel(crag, 7, 2));
    const a = duelVariation(1, 0);
    const b = duelVariation(2, 0);
    expect(a.reactionMs).toBeGreaterThanOrEqual(250);
    expect(a.reactionMs).toBeLessThan(450);
    expect([a.reactionMs, a.campCount]).not.toEqual([b.reactionMs, b.campCount]);
  });

  it('a duel ends in a win, a death or the timeout, with its foes counted', () => {
    for (let i = 0; i < 4; i++) {
      const r = runDuel(SNARL, 1, i);
      expect([r.won, r.died, r.timedOut].filter(Boolean)).toHaveLength(1);
      expect([2, 3]).toContain(r.foes);
      expect(r.refused).toBe(0);
      if (r.won) expect(r.hits).toBeGreaterThanOrEqual(r.foes);
    }
  });

  it('the readout: medians, the 90th percentile, a death as 100 % lost', () => {
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2);
    expect(quantile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.9)).toBe(9);
    expect(quantile([], 0.5)).toBeNaN();
    const r = readout([
      result({ lowest: 10 }),
      result({ lowest: 0, died: true, won: false }),
      result({ lowest: 15, fightMs: 6000 }),
    ]);
    expect(r.lostMedianPct).toBe(50);
    expect(r.deathPct).toBeCloseTo(100 / 3, 9);
    expect(r.totalMedianS).toBe(4);
    expect(r.perFoeMedianS).toBe(2);
  });

  it('bands: inclusive limits, timeouts fail a row, the kiting and order checks', () => {
    expect(inBand(30, [30, 50])).toBe(true);
    expect(inBand(29.9, [30, 50])).toBe(false);
    expect(inBand(99, undefined)).toBe(true);
    const r = readout([result({ lowest: 12 })]);
    expect(rowFailures(BAND_ROWS[0], r)).toEqual([]);
    const timeout = readout([result({ lowest: 12, won: false, timedOut: true })]);
    expect(rowFailures(BAND_ROWS[0], timeout).join()).toContain('timeouts');
    expect(kitingHolds(readout([result({ fightMs: 6000 })]), r)).toBe(true);
    expect(kitingHolds(readout([result({ fightMs: 5000 })]), r)).toBe(false);
    const times = [5000, 4000, 3000, 2000, 1000].map((t) => readout([result({ fightMs: t })]));
    expect(orderHolds(times)).toBe(true);
    expect(orderHolds([times[1], times[0]])).toBe(false);
    expect(ORDER_ROWS).toHaveLength(5);
  });
});
