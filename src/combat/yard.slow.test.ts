// Trial 1b AC2.4: 200 fights a row on the real Count Yard: a pickaxe loses, a weapon wins.
import { describe, expect, it } from 'vitest';
import { BAND_SEED, rowFailures } from './bands';
import { runRow } from './duel';
import { OAK_ROWS, THORN_ROWS, YARD_DUELS, YARD_ROWS } from './yardRows';

describe('Trial 1b AC2.4: the yard', () => {
  for (const row of [...YARD_ROWS, ...OAK_ROWS, ...THORN_ROWS]) {
    it(`${row.id} ${row.label}`, () => {
      expect(rowFailures(row, runRow(row.spec, BAND_SEED, YARD_DUELS))).toEqual([]);
    });
  }

  it('the pickaxe loses because of the story rule: with the adventure’s damage it dies less', () => {
    const [{ spec }] = YARD_ROWS;
    const without = runRow({ ...spec, rules: undefined }, BAND_SEED, YARD_DUELS);
    expect(without.deathPct).toBeLessThan(60);
  });
});
