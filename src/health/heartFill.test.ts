// The heart's fill strips (Polish 3 AC1.1): four strips of equal area, the quarters per heart.
import { describe, expect, it } from 'vitest';
import {
  HEART_BOX,
  STRIP_BORDERS,
  areaLeftOf,
  fillEdge,
  heartPolygon,
  heartQuarters,
} from './heartFill';

describe('heart strips', () => {
  const polygon = heartPolygon();
  const total = areaLeftOf(polygon, HEART_BOX);

  it('splits the heart into four strips of equal area within 1 %', () => {
    const edges = [0, ...STRIP_BORDERS, HEART_BOX];
    for (let i = 0; i < 4; i++) {
      const strip = areaLeftOf(polygon, edges[i + 1]) - areaLeftOf(polygon, edges[i]);
      expect(Math.abs(strip - total / 4) / (total / 4)).toBeLessThan(0.01);
    }
  });

  it('has rising borders inside the box, the middle one at 8', () => {
    expect(STRIP_BORDERS[0]).toBeGreaterThan(0);
    expect(STRIP_BORDERS[1]).toBeGreaterThan(STRIP_BORDERS[0]);
    expect(STRIP_BORDERS[2]).toBeGreaterThan(STRIP_BORDERS[1]);
    expect(STRIP_BORDERS[2]).toBeLessThan(HEART_BOX);
    expect(STRIP_BORDERS[1]).toBeCloseTo(8, 2);
    expect(STRIP_BORDERS[0] + STRIP_BORDERS[2]).toBeCloseTo(16, 2);
  });

  it('measures a plausible heart (a polygon, not empty)', () => {
    expect(total).toBeGreaterThan(100);
    expect(total).toBeLessThan(HEART_BOX * HEART_BOX);
    expect(areaLeftOf(polygon, -1)).toBe(0);
  });

  it('fills from the left edge to the border of its quarters', () => {
    expect(fillEdge(0)).toBe(0);
    expect(fillEdge(1)).toBe(STRIP_BORDERS[0]);
    expect(fillEdge(3)).toBe(STRIP_BORDERS[2]);
    expect(fillEdge(4)).toBe(HEART_BOX);
  });

  it('gives the quarters of each heart for 0–20', () => {
    for (let points = 0; points <= 20; points++) {
      const row = [0, 1, 2, 3, 4].map((i) => heartQuarters(points, i));
      expect(row.reduce((a, b) => a + b, 0)).toBe(points);
      // Full hearts on the left, at most one partial one, empty ones on the right.
      const partial = row.filter((q) => q > 0 && q < 4).length;
      expect(partial).toBeLessThanOrEqual(1);
      for (let i = 1; i < 5; i++) expect(row[i]).toBeLessThanOrEqual(row[i - 1]);
    }
    expect([0, 1, 2, 3, 4].map((i) => heartQuarters(19, i))).toEqual([4, 4, 4, 4, 3]);
    expect([0, 1, 2, 3, 4].map((i) => heartQuarters(13, i))).toEqual([4, 4, 4, 1, 0]);
  });
});
