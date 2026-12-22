// Trial 1d: safe light is 8 or more of block light, or by day of sky light.
import { describe, expect, it } from 'vitest';
import { packLight } from '../world/light/lightRules';
import { isDay, safeLight } from './safeLight';

describe('safeLight (Trial 1d)', () => {
  it('counts block light at any time and sky light only by day', () => {
    for (const day of [true, false]) {
      expect(safeLight(packLight(0, 8), day)).toBe(true);
      expect(safeLight(packLight(0, 7), day)).toBe(false);
      expect(safeLight(packLight(8, 0), day)).toBe(day);
      expect(safeLight(packLight(15, 7), day)).toBe(day);
      // The two channels never add up.
      expect(safeLight(packLight(7, 7), day)).toBe(false);
    }
  });

  it('day ends at sunset', () => {
    expect([0, 0.25, 0.499].map(isDay)).toEqual([true, true, true]);
    expect([0.5, 0.75, 0.999].map(isDay)).toEqual([false, false, false]);
  });
});
