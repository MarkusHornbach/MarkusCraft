// Kit 1a: areas (plan 6.4): boxes, the column index, areaAt in table order.
import { describe, expect, it } from 'vitest';
import { AreaIndex, inBox } from './areas';

describe('areas', () => {
  const index = new AreaIndex([
    { id: 'yard', boxes: [{ from: [-2, 60, -2], to: [20, 70, 3] }] },
    {
      id: 'hut',
      boxes: [
        { from: [5, 64, 0], to: [6, 66, 1] },
        { from: [40, 0, 40], to: [41, 1, 41] },
      ],
    },
  ]);

  it('Kit 1a contains reads inclusive boxes across index columns', () => {
    expect(index.contains('yard', -2, 60, -2)).toBe(true);
    expect(index.contains('yard', 20, 70, 3)).toBe(true);
    expect(index.contains('yard', 21, 70, 3)).toBe(false);
    expect(index.contains('yard', 0, 71, 0)).toBe(false);
    expect(index.contains('hut', 41, 1, 40)).toBe(true);
    expect(index.contains('nope', 0, 64, 0)).toBe(false);
    expect(index.has('hut')).toBe(true);
    expect(index.has('nope')).toBe(false);
  });

  it('Kit 1a areaAt lists the areas of a cell in table order', () => {
    expect(index.areaAt(5, 65, 1).map((a) => a.id)).toEqual(['yard', 'hut']);
    expect(index.areaAt(0, 65, 0).map((a) => a.id)).toEqual(['yard']);
    expect(index.areaAt(100, 65, 0)).toHaveLength(0);
  });

  it('Kit 1a a box may name its corners in any order', () => {
    expect(inBox({ from: [3, 3, 3], to: [1, 1, 1] }, 2, 2, 2)).toBe(true);
    const flipped = new AreaIndex([{ id: 'a', boxes: [{ from: [17, 5, 17], to: [-17, 0, -17] }] }]);
    expect(flipped.contains('a', -17, 0, 17)).toBe(true);
  });
});
