// Emergency brake of the figure motion (Test 1b, plan 6.2): 30 000 steps cost less than
// 3 × their baseline (12–18 ms, so 55 ms).
import { describe, it } from 'vitest';
import { bestOf, expectBrake, timeOf } from '../testing/timing';
import { FigureMotion, type MotionInput, createAngles } from './figureMotion';

const FRAME_MS = 1000 / 60;

function rig() {
  const input: MotionInput = {
    x: 0,
    y: 70,
    z: 0,
    yaw: 0,
    pitch: 0,
    nowMs: 1000,
    fly: false,
    busy: false,
    edits: 0,
    snaps: 0,
  };
  return { motion: new FigureMotion(), out: createAngles(), input };
}

describe('brake: figure motion', () => {
  it('30 000 steps stay within 3 × their baseline', () => {
    const rigs = [rig(), rig(), rig()];
    expectBrake('figure.motion', 55, () =>
      bestOf(5, () =>
        timeOf(() => {
          for (let f = 0; f < 10_000; f++) {
            for (let r = 0; r < 3; r++) {
              const one = rigs[r];
              one.input.x += 0.07;
              one.input.yaw += 0.01;
              one.input.busy = (f & 64) !== 0;
              one.input.nowMs += FRAME_MS;
              one.motion.step(one.input, one.out);
            }
          }
        }),
      ),
    );
  });
});
