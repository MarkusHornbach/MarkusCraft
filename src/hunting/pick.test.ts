// The crosshair against creature boxes (Phase 9C1 AC1.3).
import { describe, expect, it } from 'vitest';
import { CREATURE_PICK_MARGIN, CREATURE_PICK_MARGIN_PAD } from '../game/config';
import { PICK_STRIDE, type PickResult, creatureAim, pickCreature, pickMarginOf } from './pick';

function boxes(...list: [number, number, number, number, number][]): Float32Array {
  const out = new Float32Array(list.length * PICK_STRIDE);
  list.forEach((b, i) => out.set(b, i * PICK_STRIDE));
  return out;
}

function pick(
  eye: [number, number, number],
  dir: [number, number, number],
  data: Float32Array,
  max = 5,
): PickResult {
  const out = { index: -2, distance: 0 };
  return pickCreature(...eye, ...dir, max, data, data.length / PICK_STRIDE, out);
}

describe('pickCreature (Phase 9C1 AC1.3)', () => {
  // A box 0.6 wide, 0.6 high with its feet at (0, 0, 3).
  const one = boxes([0, 0, 3, 0.6, 0.6]);

  it('hits a box ahead at the distance of its grown face', () => {
    const r = pick([0, 0.3, 0], [0, 0, 1], one);
    expect(r.index).toBe(0);
    expect(r.distance).toBeCloseTo(3 - 0.3 - CREATURE_PICK_MARGIN, 5);
  });

  it('the margin counts: a ray just outside the box but inside the margin hits', () => {
    expect(pick([0.3 + CREATURE_PICK_MARGIN / 2, 0.3, 0], [0, 0, 1], one).index).toBe(0);
    expect(pick([0.3 + CREATURE_PICK_MARGIN * 1.5, 0.3, 0], [0, 0, 1], one).index).toBe(-1);
  });

  it('nothing behind the eye, nothing beyond the distance', () => {
    expect(pick([0, 0.3, 0], [0, 0, -1], one).index).toBe(-1);
    expect(pick([0, 0.3, 0], [0, 0, 1], one, 2).index).toBe(-1);
  });

  it('an eye inside the box picks it at distance 0', () => {
    const r = pick([0, 0.3, 3], [1, 0, 0], one);
    expect([r.index, r.distance]).toEqual([0, 0]);
  });

  it('the nearest of several wins, whatever the order', () => {
    const data = boxes([0, 0, 4, 0.6, 0.6], [5, 0, 0, 1, 1], [0, 0, 2, 0.6, 0.6]);
    const r = pick([0, 0.3, 0], [0, 0, 1], data);
    expect(r.index).toBe(2);
    const d = Math.SQRT1_2;
    expect(pick([0, 0.3, 0], [d, 0, d], boxes([3, 0, 3, 0.6, 0.6])).index).toBe(0);
    expect(pick([0, 0.3, 0], [0, 0, 1], data, 0.5).index).toBe(-1);
  });

  it('a ray from above meets the top of the box', () => {
    const r = pick([0, 3, 3], [0, -1, 0], one);
    expect(r.index).toBe(0);
    expect(r.distance).toBeCloseTo(3 - 0.6 - CREATURE_PICK_MARGIN, 5);
  });
});

describe('the pick with the held item and the input (Balance 1 AC1.2)', () => {
  const one = boxes([0, 0, 3, 0.6, 0.6]);

  it('touch and controller grow the box by the wider margin', () => {
    expect(pickMarginOf(false)).toBe(CREATURE_PICK_MARGIN);
    expect(pickMarginOf(true)).toBe(CREATURE_PICK_MARGIN_PAD);
    const out = { index: -2, distance: 0 };
    const side = 0.3 + (CREATURE_PICK_MARGIN + CREATURE_PICK_MARGIN_PAD) / 2;
    const mouse = pickCreature(side, 0.3, 0, 0, 0, 1, 5, one, 1, out, pickMarginOf(false));
    expect(mouse.index).toBe(-1);
    const pad = pickCreature(side, 0.3, 0, 0, 0, 1, 5, one, 1, out, pickMarginOf(true));
    expect(pad.index).toBe(0);
    expect(pad.distance).toBeCloseTo(3 - 0.3 - CREATURE_PICK_MARGIN_PAD, 5);
  });

  it("a creature within the item's reach is the target; beyond it, it blocks the view", () => {
    expect(creatureAim(null, 3)).toBe('none');
    expect(creatureAim(2.9, 3)).toBe('creature');
    expect(creatureAim(3, 3)).toBe('creature');
    expect(creatureAim(3.1, 3)).toBe('blocked');
    expect(creatureAim(3.1, 3.5)).toBe('creature');
  });
});
