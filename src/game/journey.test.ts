// Story 3 A4: the dark of a journey: the old picture, the new ground, the longest wait.
import { describe, expect, it } from 'vitest';
import { ROAD_FADE_MAX_MS, ROAD_FADE_MS } from './config';
import { Journey } from './journey';

const START = 5000;

describe('the dark of a journey (AC4.5)', () => {
  it('keeps the old picture exactly while the screen darkens', () => {
    const journey = new Journey(START);
    expect(journey.holdsPicture(START)).toBe(true);
    expect(journey.holdsPicture(START + ROAD_FADE_MS - 1)).toBe(true);
    expect(journey.holdsPicture(START + ROAD_FADE_MS)).toBe(false);
  });

  it('ends when a second picture with all of the ground is drawn', () => {
    const journey = new Journey(START);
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
    expect(new Journey(START).afterFrame(late - 1, 40)).toBeNull();
    expect(new Journey(START).afterFrame(late, 40)).toEqual({ ms: ROAD_FADE_MAX_MS, pending: 40 });
    expect(new Journey(START, Infinity).afterFrame(late * 10, 40)).toBeNull();
  });
});
