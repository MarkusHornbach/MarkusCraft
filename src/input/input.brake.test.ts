// Emergency brake of the controller mapping (Test 1b, plan 6.2): 10 000 updates cost less
// than 3 × their baseline (8.3 ms, rounded up to 25 ms).
import { describe, it } from 'vitest';
import { bestOf, expectBrake, timeOf } from '../testing/timing';
import { PadMapper } from './padMapping';

function snapshot(buttons: Record<number, number>, axes: number[]) {
  const values: number[] = [];
  for (let i = 0; i < 17; i++) values.push(buttons[i] ?? 0);
  return { buttons: values, axes };
}

describe('brake: input', () => {
  it('10 000 mapper updates stay within 3 × their baseline', () => {
    const snapshots = [
      snapshot({ 0: 1, 6: 0.7, 7: 0.4, 10: 1, 12: 1 }, [0.4, -0.9, 1, 0.3]),
      snapshot({ 1: 1, 5: 1, 7: 1, 15: 1 }, [-0.2, 0.6, -0.97, -0.5]),
    ];
    expectBrake('input.pad', 25, () =>
      bestOf(10, () => {
        const mapper = new PadMapper();
        return timeOf(() => {
          for (let i = 0; i < 10_000; i++) mapper.update(snapshots[i & 1], 16);
        });
      }),
    );
  });
});
