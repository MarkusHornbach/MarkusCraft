// Emergency brake of the host (Test 1b, plan 6.2): one action validated and applied by the
// host of four players costs less than 3 × its baseline (0.011 ms).
import { describe, expect, it } from 'vitest';
import { fourPlayers } from '../testing/netFour';
import { expectBrake } from '../testing/timing';

describe('brake: net', () => {
  it('one action on the host stays within 3 × its baseline', async () => {
    const rig = await fourPlayers();
    const spawn = { ...rig.hostPose };
    const cells: { x: number; y: number; z: number }[] = [];
    for (let dz = -3; dz <= 3; dz++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (Math.abs(dx) < 2 && Math.abs(dz) < 2) continue;
        const x = Math.floor(spawn.x) + dx;
        const z = Math.floor(spawn.z) + dz;
        for (let y = Math.floor(spawn.y) + 3; y > spawn.y - 3; y--) {
          if (rig.world.getBlock(x, y, z) === 0 && rig.world.getBlock(x, y - 1, z) !== 0) {
            cells.push({ x, y, z });
            break;
          }
        }
      }
    }
    expect(cells.length).toBeGreaterThan(20);
    const run = (count: number): number => {
      let ms = 0;
      for (let i = 0; i < count; i++) {
        const cell = cells[(i >> 1) % cells.length];
        const start = performance.now();
        rig.host.local.submit(
          i % 2 === 0 ? { kind: 'place', ...cell, slot: 0 } : { kind: 'break', ...cell },
        );
        ms += performance.now() - start;
        if (i % 100 === 99) rig.net.advance(0);
      }
      return ms / count;
    };
    run(500);
    expectBrake('net.action', 0.035, () => {
      let best = Infinity;
      for (let round = 0; round < 5; round++) best = Math.min(best, run(2000));
      return best;
    });
  });
});
