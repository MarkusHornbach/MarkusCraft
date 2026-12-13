// The target bands of Balance 1 (plan 6.8, set A) on the real pure core: B1–B7, F1, K1, O1.
import { describe, expect, it } from 'vitest';
import {
  BAND_DUELS,
  BAND_ROWS,
  BAND_SEED,
  FOOD_ROWS,
  KITE_ROW,
  ORDER_ROWS,
  kitingHolds,
  orderHolds,
  rowFailures,
} from './bands';
import { type DuelReadout, runRow } from './duel';

const cache = new Map<string, DuelReadout>();
function measured(id: string, spec: Parameters<typeof runRow>[0]): DuelReadout {
  let r = cache.get(id);
  if (!r) {
    r = runRow(spec, BAND_SEED, BAND_DUELS);
    cache.set(id, r);
  }
  return r;
}

/**
 * Criteria the tuning could not meet, pinned exactly so a change is seen (none since the
 * owner set B1's deaths to at most 2 %, 2026-12-13).
 */
const KNOWN: Record<string, string[]> = {};

describe('the bands (Balance 1a AC1.6)', () => {
  for (const row of [...BAND_ROWS, ...FOOD_ROWS]) {
    it(`${row.id} holds`, () => {
      expect(rowFailures(row, measured(row.id, row.spec))).toEqual(KNOWN[row.id] ?? []);
    });
  }

  it('K1: the kiter never dies and takes at least 1.5× B1', () => {
    const kite = measured(KITE_ROW.id, KITE_ROW.spec);
    expect(rowFailures(KITE_ROW, kite)).toEqual([]);
    expect(kitingHolds(kite, measured('B1', BAND_ROWS[0].spec))).toBe(true);
  });

  it('O1: the time to kill falls from hand to iron sword', () => {
    expect(orderHolds(ORDER_ROWS.map((r) => measured(r.id, r.spec)))).toBe(true);
  });
});
