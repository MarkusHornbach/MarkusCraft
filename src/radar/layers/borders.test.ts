// Map 1b AC8.1 (ring borders and the warning edge) and AC8.3's label rule, in Node.
import { describe, expect, it } from 'vitest';
import { MAP_BORDER_WARN, RING_WIDTH, SAFE_RADIUS } from '../../game/config';
import { ringOf } from '../../creatures/species';
import {
  borderLabel,
  borderRadius,
  borderWarning,
  boxesOverlap,
  placeBorderLabel,
  shownBorders,
  warningAlpha,
} from './borders';

const SPAWN = { x: 10, z: -20 };
/** A feet position `d` blocks from the spawn cell's centre in direction `a` (0 north). */
function at(d: number, a: number): { x: number; z: number } {
  return { x: SPAWN.x + 0.5 + Math.sin(a) * d, z: SPAWN.z + 0.5 - Math.cos(a) * d };
}

describe('ring borders', () => {
  it('Map 1b AC8.1 shows the borders up to the player ring plus the next one', () => {
    expect(shownBorders(0).map((b) => b.radius)).toEqual([176]);
    expect(shownBorders(1).map((b) => b.radius)).toEqual([176, 304]);
    expect(shownBorders(2).map((b) => b.radius)).toEqual([176, 304, 432]);
    expect(shownBorders(3).map((b) => b.k)).toEqual([0, 1, 2, 3]);
    expect(borderRadius(0)).toBe(SAFE_RADIUS);
    expect(borderRadius(2)).toBe(SAFE_RADIUS + 2 * RING_WIDTH);
    expect(borderLabel(0)).toBe('Ring 1');
    expect(borderLabel(1)).toBe('Ring 2');
    // The next border outward of every ring is its own border k = ring.
    for (const d of [0, 100, 175, 176, 250, 303, 304, 500]) {
      const ring = ringOf(d);
      const borders = shownBorders(ring);
      expect(borders[borders.length - 1].radius).toBeGreaterThan(d);
    }
  });

  it('Map 1b AC8.1 warns only within 16 of the next border, pointing away from the spawn', () => {
    for (const a of [0, Math.PI / 2, 2, -2.5]) {
      expect(borderWarning(at(176 - MAP_BORDER_WARN - 0.5, a), SPAWN, 0)).toBeNull();
      expect(borderWarning(at(100, a), SPAWN, 0)).toBeNull();
      const w = borderWarning(at(170, a), SPAWN, 0);
      expect(w).not.toBeNull();
      expect(w?.dist).toBeCloseTo(6, 6);
      expect(Math.cos((w?.angle ?? 0) - a)).toBeCloseTo(1, 6);
    }
    // Ring 1's next border is 304: no warning at 170, one at 300.
    expect(borderWarning(at(170, 1), SPAWN, 1)).toBeNull();
    expect(borderWarning(at(300, 1), SPAWN, 1)?.dist).toBeCloseTo(4, 6);
    // Past the border (an override below the player's ring) counts as on it.
    expect(borderWarning(at(200, 1), SPAWN, 0)?.dist).toBe(0);
    expect(warningAlpha(0)).toBe(1);
    expect(warningAlpha(MAP_BORDER_WARN)).toBeCloseTo(0.35, 6);
    expect(warningAlpha(4)).toBeGreaterThan(warningAlpha(12));
  });
});

describe('border labels', () => {
  const size = 300;
  const c = size / 2;

  it('Map 1b AC8.3 never puts a label on the centre band or over a scale label', () => {
    const scale = [
      { x: c + 5, y: 52, w: 14, h: 10 },
      { x: c + 5, y: 102, w: 14, h: 10 },
    ];
    // Borders centred on spawns at various places, some crossing the centre line on top.
    for (const [sx, sy, r] of [
      [c, c + 120, 200],
      [c + 40, c + 260, 330],
      [c - 90, c - 10, 120],
      [c, c, 100],
    ]) {
      const box = placeBorderLabel(sx, sy, r, 40, 15, size, c - 4, c + 23, scale);
      expect(box, `${sx} ${sy} ${r}`).not.toBeNull();
      if (!box) continue;
      expect(box.x >= c + 23 || box.x + box.w <= c - 4).toBe(true);
      for (const s of scale) expect(boxesOverlap(box, s)).toBe(false);
      expect(box.y + box.h / 2).toBeLessThan(c);
      // The box's centre lies on its circle.
      const d = Math.hypot(box.x + box.w / 2 - sx, box.y + box.h / 2 - sy);
      expect(d).toBeCloseTo(r, 6);
    }
  });

  it('moves along the circle past a box in the way, and gives up without room', () => {
    const free = placeBorderLabel(c, c + 120, 200, 40, 15, size, c - 4, c + 23, []);
    const blocked = free ? [free] : [];
    const moved = placeBorderLabel(c, c + 120, 200, 40, 15, size, c - 4, c + 23, blocked);
    expect(moved).not.toBeNull();
    if (free && moved) expect(boxesOverlap(free, moved)).toBe(false);
    // A circle wholly below the middle has no spot in the top half.
    expect(placeBorderLabel(c, size - 20, 10, 40, 15, size, c - 4, c + 23, [])).toBeNull();
  });
});
