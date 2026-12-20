// Guide 1c AC2.1: every window cell of the hold can be filled from inside and from outside.
import { describe, expect, it } from 'vitest';
import { layoutOf } from '../baseLayout';
import { reachableFaces, storyBlockReader } from '../sockets';
import { HOLD_WINDOWS } from './templates';
import { STORY_2 } from './story2';

describe('the hold windows (Guide 1c)', () => {
  it('Guide 1c AC2.1: each window cell has a reachable face from inside and one from outside', () => {
    const layout = layoutOf(STORY_2);
    const yard = layout.markers.get('hold.yard');
    if (!yard) throw new Error('no yard');
    const get = storyBlockReader(STORY_2);
    const inside = (x: number, z: number): boolean =>
      x >= yard.from[0] && x < yard.to[0] + 1 && z >= yard.from[2] && z < yard.to[2] + 1;
    expect(HOLD_WINDOWS).toHaveLength(6);
    for (let i = 1; i <= HOLD_WINDOWS.length; i++) {
      const m = layout.markers.get(`hold.win-${i}`);
      if (!m) throw new Error(`no marker ${i}`);
      const cell = m.from;
      const fromInside = reachableFaces(get, cell, (px, _py, pz) => inside(px, pz));
      const fromOutside = reachableFaces(get, cell, (px, _py, pz) => !inside(px, pz));
      expect(fromInside, `win-${i} inside`).toBeGreaterThan(0);
      expect(fromOutside, `win-${i} outside`).toBeGreaterThan(0);
      expect(fromInside + fromOutside, `win-${i}`).toBeGreaterThanOrEqual(2);
    }
  });
});
