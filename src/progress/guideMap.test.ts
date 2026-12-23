import { describe, expect, it } from 'vitest';
import { Block } from '../world/blocks';
import { directionText, siteCountText, trackerExtras } from './guideMap';
import { raw } from '../text/text';

const feet = { x: 100.5, z: 100.5 };

describe('directionText (Guide 1b AC5.1)', () => {
  it('names the eight directions, N being −z', () => {
    const at = (dx: number, dz: number) => directionText(feet, { x: 100 + dx, z: 100 + dz });
    expect(at(0, -20)).toBe('N 20');
    expect(at(14, -14)).toBe('NE 20');
    expect(at(20, 0)).toBe('E 20');
    expect(at(14, 14)).toBe('SE 20');
    expect(at(0, 20)).toBe('S 20');
    expect(at(-14, 14)).toBe('SW 20');
    expect(at(-20, 0)).toBe('W 20');
    expect(at(-14, -14)).toBe('NW 20');
  });
  it('rounds to 10 above 50 and says nothing when near', () => {
    expect(directionText(feet, { x: 100, z: 100 - 237 })).toBe('N 240');
    expect(directionText(feet, { x: 100, z: 100 - 50 })).toBe('N 50');
    expect(directionText(feet, { x: 102, z: 101 })).toBeNull();
    expect(directionText(feet, { x: 100, z: 94 })).toBe('N 6');
  });
});

describe('tracker extras', () => {
  it('shows a count, the direction, or the base', () => {
    const count = { filled: 3, total: 6, block: Block.PLANKS };
    expect(siteCountText(count)).toMatch(/ 3 \/ 6$/);
    expect(trackerExtras(raw('–'), null, null)).toBe('–');
    expect(trackerExtras(raw('–'), null, raw('NE 240'))).toBe('– · NE 240');
    expect(trackerExtras(raw('–'), count, raw('NE 240'))).toMatch(/^· .* 3 \/ 6 · NE 240$/);
  });
});
