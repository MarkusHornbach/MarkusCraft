// Map 1a AC4.2: the overlap rule.
import { describe, expect, it } from 'vitest';
import { MAP_OVERLAP_SHARE, MAP_SHRINK } from '../../game/config';
import { Declutter, MAP_SYMBOL_MIN_PX } from './declutter';

interface Sym {
  x: number;
  y: number;
  r: number;
  p: number;
  d: number;
  k: number;
}

function run(symbols: readonly Sym[]): { scale: number[]; radius: number[] } {
  const dc = new Declutter();
  dc.reset(symbols.length);
  for (const s of symbols) dc.add(s.x, s.y, s.r, s.p, s.d, s.k);
  dc.run();
  return {
    scale: [...dc.scale.subarray(0, symbols.length)],
    radius: [...dc.radius.subarray(0, symbols.length)],
  };
}

describe('Declutter', () => {
  it('Map 1a AC4.2 priority, then distance, decides; the loser shrinks or is left out', () => {
    // Same spot: the place (priority 2) beats the nearer ore (priority 3), which is left out.
    const same = run([
      { x: 0, y: 0, r: 5, p: 3, d: 1, k: 0 },
      { x: 0, y: 0, r: 5, p: 2, d: 9, k: 2 },
    ]);
    expect(same.scale).toEqual([0, 1]);
    // Same priority: the nearer wins.
    const near = run([
      { x: 0, y: 0, r: 5, p: 3, d: 9, k: 0 },
      { x: 1, y: 0, r: 5, p: 3, d: 2, k: 0 },
    ]);
    expect(near.scale).toEqual([0, 1]);
    // Half overlapping: shrinking clears it.
    const shrink = run([
      { x: 0, y: 0, r: 6, p: 2, d: 1, k: 2 },
      { x: 9.5, y: 0, r: 6, p: 3, d: 2, k: 0 },
    ]);
    expect(shrink.scale[0]).toBe(1);
    expect(shrink.scale[1]).toBeCloseTo(MAP_SHRINK);
    // Never smaller than the readable minimum.
    const small = run([
      { x: 0, y: 0, r: 4, p: 2, d: 1, k: 2 },
      { x: 6.8, y: 0, r: 4, p: 3, d: 2, k: 0 },
    ]);
    expect(small.radius[1]).toBe(MAP_SYMBOL_MIN_PX);
    // Apart: both at full size.
    expect(
      run([
        { x: 0, y: 0, r: 5, p: 3, d: 1, k: 0 },
        { x: 30, y: 0, r: 5, p: 3, d: 2, k: 0 },
      ]).scale,
    ).toEqual([1, 1]);
  });

  it('Map 1a AC4.2 does not depend on the input order and keeps the overlap limit', () => {
    const symbols: Sym[] = [];
    let seed = 7;
    const next = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let i = 0; i < 60; i++) {
      symbols.push({
        x: Math.round(next() * 120),
        y: Math.round(next() * 120),
        r: 4 + Math.floor(next() * 3),
        p: 2 + Math.floor(next() * 2),
        d: Math.round(next() * 50),
        k: Math.floor(next() * 6),
      });
    }
    const a = run(symbols);
    const reversed = run([...symbols].reverse());
    expect([...reversed.scale].reverse()).toEqual(a.scale);
    for (let i = 0; i < symbols.length; i++) {
      for (let j = i + 1; j < symbols.length; j++) {
        if (a.radius[i] === 0 || a.radius[j] === 0) continue;
        const d = Math.hypot(symbols[i].x - symbols[j].x, symbols[i].y - symbols[j].y);
        const overlap = a.radius[i] + a.radius[j] - d;
        expect(overlap).toBeLessThanOrEqual(
          MAP_OVERLAP_SHARE * Math.min(a.radius[i], a.radius[j]) + 1e-9,
        );
      }
    }
  });

  it('reuses its arrays between frames', () => {
    const dc = new Declutter();
    dc.reset(4);
    const x = dc.x;
    dc.reset(3);
    expect(dc.x).toBe(x);
    dc.reset(100);
    expect(dc.x.length).toBeGreaterThanOrEqual(100);
  });
});
