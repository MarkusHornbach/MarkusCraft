// CreatureSim.step is cheap (Phase 9A1 AC4.6): 32 active creatures ≤ 0.15 ms per tick
// (median), every camp asleep ≤ 0.01 ms. Phase 9D1 AC9.1: 16 Snarlstumps chasing (with sight
// checks) plus 16 animals ≤ 0.2 ms per tick. Phase 9E1 AC9.1: 4 Cragkeepers lunging, 12
// Snarlstumps and 16 animals ≤ 0.25 ms.
import { describe, expect, it } from 'vitest';
import { CREATURE_CAP } from '../game/config';
import { flatSim } from '../testing/creatureWorlds';
import { expectFasterThan } from '../testing/timing';
import type { PlayerPoint } from './brain';
import { CREATURE_DT } from './CreatureSim';
import { SpeciesId } from './species';
import { guardHome } from '../guards/chamber';
import { darkSim, darkSite } from '../combat/darkRun';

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
    expectFasterThan(median, 0.15, 'sim.median');
    expectFasterThan(asleep, 0.01, 'sim.asleep');
  });
});

describe('creature sim speed with enemies (Phase 9D1 AC9.1)', () => {
  it('steps 16 chasing Snarlstumps and 16 animals within the limit', () => {
    const { sim, view } = flatSim(40, 5);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      sim.spawnCamp(SpeciesId.TUFTHOP, Math.cos(a) * 20, Math.sin(a) * 20, 4);
      const b = a + Math.PI / 4;
      sim.spawnCamp(SpeciesId.SNARLSTUMP, Math.cos(b) * 10, Math.sin(b) * 10, 4, 1 + (i % 2));
    }
    // A target walks a small circle among the Snarlstump camps: they chase, wind up and slam.
    const player: PlayerPoint = { x: 0, y: 40, z: 0, id: 0, target: true };
    let t = 0;
    const tick = (): void => {
      t += CREATURE_DT * 1000;
      const s = t / 1000;
      player.x = Math.cos(s / 3) * 6;
      player.z = Math.sin(s / 3) * 6;
      sim.step(t, [player], view);
    };
    for (let i = 0; i < 400; i++) tick();
    expect(sim.count).toBe(CREATURE_CAP);
    expect(sim.hostileActive).toBe(16);
    const slamsBefore = sim.stats.strikes + sim.stats.missed;
    const times: number[] = [];
    for (let round = 0; round < 50; round++) {
      const start = performance.now();
      for (let i = 0; i < 20; i++) {
        tick();
      }
      times.push((performance.now() - start) / 20);
    }
    expect(sim.hostileActive).toBe(16);
    // They wind up and slam (Balance 1: a pulled camp mostly misses a walking target).
    expect(sim.stats.strikes + sim.stats.missed).toBeGreaterThan(slamsBefore);
    times.sort((a, b) => a - b);
    const median = times[times.length >> 1];
    console.log(`sim step: 16 Snarlstumps + 16 animals median ${median.toFixed(4)} ms`);
    expectFasterThan(median, 0.2, 'sim.hostile');
  });
});

describe('creature sim speed with guards (Phase 9E1 AC9.1)', () => {
  it('steps 4 lunging Cragkeepers, 12 chasing Snarlstumps and 16 animals within the limit', () => {
    const { sim, view } = flatSim(40, 5);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      sim.spawnCamp(SpeciesId.TUFTHOP, Math.cos(a) * 20, Math.sin(a) * 20, 4);
      const b = a + Math.PI / 4;
      sim.spawnCamp(SpeciesId.SNARLSTUMP, Math.cos(b) * 10, Math.sin(b) * 10, 3, 1 + (i % 2));
      // A guard test camp whose chamber box lies on the target's circle.
      const site = {
        shaftX: Math.floor(Math.cos(a) * 6),
        shaftZ: Math.floor(Math.sin(a) * 6),
        floorY: 40,
      };
      const home = guardHome({ x: site.shaftX, z: site.shaftZ });
      sim.spawnCamp(SpeciesId.CRAGKEEPER, home.x, home.z, 1, 1 + (i % 2), site);
    }
    const player: PlayerPoint = { x: 0, y: 40, z: 0, id: 0, target: true };
    let t = 0;
    const tick = (): void => {
      t += CREATURE_DT * 1000;
      const s = t / 1000;
      player.x = Math.cos(s / 3) * 6;
      player.z = Math.sin(s / 3) * 6;
      sim.step(t, [player], view);
    };
    for (let i = 0; i < 400; i++) tick();
    expect(sim.count).toBe(CREATURE_CAP);
    expect(sim.hostileActive).toBe(16);
    expect(sim.guardsActive).toBe(4);
    const lungesBefore = sim.stats.lungeStrikes + sim.stats.lungeMisses;
    const times: number[] = [];
    for (let round = 0; round < 50; round++) {
      const start = performance.now();
      for (let i = 0; i < 20; i++) tick();
      times.push((performance.now() - start) / 20);
    }
    expect(sim.guardsActive).toBe(4);
    expect(sim.stats.lungeStrikes + sim.stats.lungeMisses).toBeGreaterThan(lungesBefore);
    times.sort((a, b) => a - b);
    const median = times[times.length >> 1];
    console.log(
      `sim step: 4 Cragkeepers + 12 Snarlstumps + 16 animals median ${median.toFixed(4)} ms`,
    );
    expectFasterThan(median, 0.25, 'sim.guard');
  });
});

describe('creature sim speed with Murklings (Trial 1d AC4.6)', () => {
  it('steps six Murklings hunting a player to and fro within the limit', () => {
    const site = darkSite();
    const sim = darkSim(site);
    const [x0, y, z] = site.lights[2];
    const player: PlayerPoint = { x: x0 + 0.5, y, z: z + 0.5, id: 0, target: true };
    let t = 0;
    const tick = (): void => {
      t += CREATURE_DT * 1000;
      // Along the longest dark run and back, in and out of the light.
      player.x = x0 + 10.5 + Math.sin(t / 2000) * 10;
      sim.step(t, [player], site.view);
    };
    for (let i = 0; i < 400; i++) tick();
    expect(sim.count).toBe(6);
    const before = sim.stats.strikes;
    const times: number[] = [];
    for (let round = 0; round < 50; round++) {
      const start = performance.now();
      for (let i = 0; i < 20; i++) tick();
      times.push((performance.now() - start) / 20);
    }
    expect(sim.stats.strikes).toBeGreaterThan(before);
    times.sort((a, b) => a - b);
    const median = times[times.length >> 1];
    console.log(`sim step: 6 Murklings median ${median.toFixed(4)} ms`);
    expectFasterThan(median, 0.2, 'sim.murklings');
  });
});
