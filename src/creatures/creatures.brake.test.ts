// Emergency brake of the creature sim (Test 1b, plan 6.2): a tick with 32 active creatures
// costs less than 3 × its baseline (0.11 ms).
import { describe, it } from 'vitest';
import { CREATURE_DT } from './CreatureSim';
import { flatSim } from '../testing/creatureWorlds';
import { bestOf, expectBrake, timeOf } from '../testing/timing';
import { SpeciesId } from './species';

describe('brake: creature sim', () => {
  it('a tick with 32 active creatures stays within 3 × its baseline', () => {
    const { sim, view } = flatSim(40, 5);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      sim.spawnCamp(SpeciesId.TUFTHOP, Math.cos(a) * 20, Math.sin(a) * 20, 4);
    }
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
    expectBrake('creatures.tick', 0.33, () =>
      bestOf(
        30,
        () =>
          timeOf(() => {
            for (let i = 0; i < 20; i++) tick();
          }) / 20,
      ),
    );
  });
});
