// Story 3 A4: the dark of a journey: the old picture, the new ground, the longest wait.
import { describe, expect, it } from 'vitest';
import { ROAD_FADE_MAX_MS, ROAD_FADE_MS, ROAD_FRAME_MAX_MS } from './config';
import { Journey } from './journey';

const START = 5000;

/** A journey whose first frame, with everything still to load, was at `START`. */
function begun(maxMs?: number): Journey {
  const journey = new Journey(maxMs);
  expect(journey.holdsPicture(START - 300)).toBe(true);
  expect(journey.afterFrame(START, 80)).toBeNull();
  return journey;
}

/** Frames every 100 ms with `pending` chunks to load: when the picture returned, and the report. */
function run(journey: Journey, untilMs: number, pending: number) {
  for (let now = START + 100; now <= untilMs; now += 100) {
    const report = journey.afterFrame(now, pending);
    if (report) return report;
  }
  return null;
}

describe('the dark of a journey (AC4.5)', () => {
  it('keeps the old picture exactly while the screen darkens', () => {
    const journey = begun();
    expect(journey.holdsPicture(START + ROAD_FADE_MS - 1)).toBe(true);
    expect(journey.holdsPicture(START + ROAD_FADE_MS)).toBe(false);
  });

  it('ends when a second picture with all of the ground is drawn', () => {
    const journey = begun();
    // Nothing to load, but the screen is not dark yet.
    expect(journey.afterFrame(START + 100, 0)).toBeNull();
    expect(journey.afterFrame(START + ROAD_FADE_MS, 7)).toBeNull();
    expect(journey.afterFrame(START + 600, 0)).toBeNull();
    // An edit woke a chunk again: the wait begins anew.
    expect(journey.afterFrame(START + 620, 1)).toBeNull();
    expect(journey.afterFrame(START + 640, 0)).toBeNull();
    expect(journey.afterFrame(START + 660, 0)).toEqual({ ms: 660, pending: 0 });
  });

  it('ends at the limit with what is still missing, unless there is none', () => {
    const late = START + ROAD_FADE_MAX_MS;
    expect(run(begun(), late - 100, 40)).toBeNull();
    expect(run(begun(), late, 40)).toEqual({ ms: ROAD_FADE_MAX_MS, pending: 40 });
    expect(run(begun(Infinity), late * 10, 40)).toBeNull();
  });

  it('a tab that was hidden loads its ground before the picture returns', () => {
    const journey = begun();
    const back = START + 10 * ROAD_FADE_MAX_MS;
    expect(journey.afterFrame(back, 40)).toBeNull();
    expect(journey.afterFrame(back + 16, 0)).toBeNull();
    expect(journey.afterFrame(back + 32, 0)?.pending).toBe(0);
    expect(ROAD_FRAME_MAX_MS).toBeLessThan(ROAD_FADE_MAX_MS);
  });
});
