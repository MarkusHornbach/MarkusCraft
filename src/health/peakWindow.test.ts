// The pose window of the host's fall cap and the vitals' clock shift (Phase 9 part B2).
import { describe, expect, it } from 'vitest';
import { PeakWindow } from './peakWindow';
import { FRESH_VITALS, shiftVitals } from './vitals';

describe('PeakWindow (Phase 9B2 AC9.1)', () => {
  it('Phase 9B2 AC9.1: keeps the highest pose of the last 10 s and forgets older ones', () => {
    const w = new PeakWindow(10_000);
    expect(w.peak(0)).toBe(-Infinity);
    w.note(1_000, 70);
    w.note(1_500, 90);
    w.note(4_000, 75);
    expect(w.peak(4_000)).toBe(90);
    expect(w.peak(11_000)).toBe(90);
    // Past the window (and its one-second bucket) the climb is gone.
    expect(w.peak(13_000)).toBe(75);
    expect(w.peak(30_000)).toBe(-Infinity);
    // A bucket used again starts over.
    w.note(23_200, 60);
    expect(w.peak(23_500)).toBe(60);
    w.clear();
    expect(w.peak(23_500)).toBe(-Infinity);
  });
});

describe('shiftVitals (Phase 9B2 AC9.5)', () => {
  it('Phase 9B2 AC9.5: moves every time to another clock and keeps the empty ones', () => {
    expect(shiftVitals(FRESH_VITALS, 500)).toEqual(FRESH_VITALS);
    expect(
      shiftVitals(
        { lastDamageMs: 100, protectedUntilMs: 300, regenDueMs: 200, hitReadyMs: -Infinity },
        -100,
      ),
    ).toEqual({ lastDamageMs: 0, protectedUntilMs: 200, regenDueMs: 100, hitReadyMs: -Infinity });
  });
});
