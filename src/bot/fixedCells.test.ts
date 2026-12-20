// Story 2b: the unbreakable template cells the bot's straight ways keep clear of.
import { describe, expect, it } from 'vitest';
import { layoutOf } from '../story/baseLayout';
import { STORY_1 } from '../story/story1/story1';
import { STORY_2 } from '../story/story2/story2';
import { FixedCells } from './fixedCells';

const layout = layoutOf(STORY_2);
const fixed = new FixedCells(layout);
const hold = layout.placed.find((p) => p.id === 'hold');
if (!hold) throw new Error('no hold');
const [x0, y0, z0] = hold.box.from;
const [x1, y1, z1] = hold.box.to;
// Guide 1c: the hold's template has a 3-cell apron of base terrain around its walls.
const A = 3;
const inside: [number, number, number] = [x0 + A + 7, y0 + 1, z0 + A + 7];

describe('Story 2b: FixedCells', () => {
  it('Story 2b: lists the hold’s wardstone walls, never its breakable cells', () => {
    expect(fixed.size).toBeGreaterThan(0);
    expect(fixed.boxes).toContainEqual(hold.box);
    // The west wall's column near a corner holds wardstone; a yard column off the crown none.
    expect(fixed.inColumn(x0 + A, z0 + A + 2, y0, y1)).toBe(true);
    expect(fixed.inColumn(x0 + A + 4, z0 + A + 10, y0, y1)).toBe(false);
  });

  it('Story 2b: a straight way through the wall crosses; one past the hold does not', () => {
    const west: [number, number, number] = [x0 - 20, y0 + 1, z0 + A + 2];
    expect(fixed.crosses(west, [x0 + A + 3, y0 + 1, z0 + A + 2])).toBe(true);
    // Along the outside, three columns off the wall.
    expect(fixed.crosses([x0 - 3, y0 + 1, z0 - 20], [x0 - 3, y0 + 1, z1 + 20])).toBe(false);
    // Far above the walls (the band is the way's heights).
    expect(fixed.crosses([x0 - 20, y1 + 10, z0 + 2], [x1 + 20, y1 + 10, z0 + 2])).toBe(false);
  });

  it('Story 2b: the first box the way enters, and the column before it (two off its edge)', () => {
    const first = fixed.firstBox([x0 - 20, y0 + 1, z0 + 2], inside);
    expect(first?.box).toEqual(hold.box);
    expect(first?.before[0]).toBe(x0 - 3);
    expect(fixed.firstBox([x0 - 30, y0, z0 - 30], [x0 - 30, y0, z0 - 60])).toBeNull();
  });

  it('Story 2b: a story whose templates hold nothing unbreakable on the way stays as before', () => {
    const one = new FixedCells(layoutOf(STORY_1));
    // Story 1's ways were measured without the detour; its bot run is unchanged in outcome
    // (story1.slow.test.ts). Here only: the structure builds and answers.
    expect(one.crosses([0, 60, 0], [0, 60, 0])).toBe(false);
  });
});
