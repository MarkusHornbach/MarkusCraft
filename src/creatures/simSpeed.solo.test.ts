// CreatureSim.step is cheap (Phase 9A1 AC4.6): 32 active creatures ≤ 0.15 ms per tick
// (median), every camp asleep ≤ 0.01 ms.
import { describe, expect, it } from 'vitest';
import { CREATURE_CAP } from '../game/config';
import { flatSim } from '../testing/creatureWorlds';
import { expectFasterThan } from '../testing/timing';
import { CREATURE_DT } from './CreatureSim';
import { SpeciesId } from './species';

describe('creature sim speed (Phase 9A1 AC4.6)', () => {
  it('steps 32 creatures within the limit and sleeping camps for almost nothing', () => {
    const { sim, view } = flatSim(40, 5);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      sim.spawnCamp(SpeciesId.TUFTHOP, Math.cos(a) * 20, Math.sin(a) * 20, 4);
    }
    // A player walks among the camps, so creatures flee and wander.
    const player = { x: 0, y: 40, z: 0 };
    let t = 0;
    const tick = (): void => {
      t += CREATURE_DT * 1000;
      const s = t / 1000;
      player.x = Math.cos(s / 4) * 20;
      player.z = Math.sin(s / 4) * 20;
      sim.step(t, [player], view);
    };
    for (let i = 0; i < 400; i++) tick();
    expect(sim.count).toBe(CREATURE_CAP);
    const times: number[] = [];
    for (let round = 0; round < 50; round++) {
      const start = performance.now();
      for (let i = 0; i < 20; i++) tick();
      times.push((performance.now() - start) / 20);
    }
    expect(sim.count).toBe(CREATURE_CAP);
    times.sort((a, b) => a - b);
    const median = times[times.length >> 1];

    // Every camp asleep: the player far away (after the lookup on its chunk change).
    player.x = 500;
    player.z = 500;
    const far = { x: 500, y: 40, z: 500 };
    for (let i = 0; i < 20; i++) {
      t += CREATURE_DT * 1000;
      sim.step(t, [far], view);
    }
    expect(sim.count).toBe(0);
    let asleep = Infinity;
    for (let round = 0; round < 50; round++) {
      const start = performance.now();
      for (let i = 0; i < 100; i++) {
        t += CREATURE_DT * 1000;
        sim.step(t, [far], view);
      }
      asleep = Math.min(asleep, (performance.now() - start) / 100);
    }
    console.log(
      `sim step: 32 creatures median ${median.toFixed(4)} ms, asleep ${asleep.toFixed(5)} ms`,
    );
    expectFasterThan(median, 0.15);
    expectFasterThan(asleep, 0.01);
  });
});
