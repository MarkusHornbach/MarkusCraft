// Trial 1d AC4.1 to AC4.3: what the dark costs a runner, and ten minutes of lights set and taken.
import { describe, expect, it } from 'vitest';
import type { PlayerPoint } from '../creatures/brain';
import { CreatureState } from '../creatures/brain';
import { CREATURE_TICK_MS } from '../creatures/CreatureSim';
import { isDay, safeLight } from '../enemies/safeLight';
import { CREATURE_THINK_HZ, MURKLING_BITE } from '../game/config';
import { KIT_DARK } from '../story/testStories';
import { mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import { darkReadout, darkSim, darkSite } from './darkRun';

const RUNS = 200;
const SEED = 1346;

describe('Trial 1d AC4.1, AC4.3: dark runs at a sprint', () => {
  it.each([
    [4, 3],
    [7, 6],
    [9, 9],
  ] as const)('%i dark steps cost %i as the median, at most one bite more', (steps, lost) => {
    const r = darkReadout({ steps, gait: 'sprint', weapon: null }, SEED, RUNS);
    expect(r.medianLost).toBe(lost);
    expect(r.maxLost).toBeLessThanOrEqual(lost + MURKLING_BITE);
    expect(r.safeBites).toBe(0);
  });
});

describe('Trial 1d AC4.2, AC4.3: ten minutes with lights set and taken', () => {
  it('nobody stands in safe light longer than one think step, no bite reaches into it', () => {
    const site = darkSite();
    const sim = darkSim(site);
    const { world } = site;
    const rng = mulberry32(SEED);
    const [x0, y, z0] = site.lights[0];
    const x1 = site.lights[3][0];
    const day = isDay(KIT_DARK.time);
    const lit = (x: number, fy: number, z: number): boolean =>
      safeLight(world.getLight(Math.floor(x), Math.floor(fy + 1e-6), Math.floor(z)) ?? 0, day);
    const p: PlayerPoint = { x: x0 + 0.5, y, z: z0 + 0.5, id: 0, target: true };
    const torches: [number, number, number][] = [];
    const since = new Map<number, { litMs: number; stoodMs: number; x: number; z: number }>();
    let goal = p.x;
    let longestLit = 0;
    let longestStood = 0;
    let safeBites = 0;
    let bites = 0;
    let changes = 0;
    for (let tick = 0; tick < 600_000 / CREATURE_TICK_MS; tick++) {
      if (tick % 40 === 0) {
        // Every two seconds a light more or less, anywhere in the corridor or a niche.
        const old = torches.length > 4 || rng() < 0.4 ? torches.shift() : undefined;
        if (old) world.setBlock(...old, Block.AIR);
        else {
          const at: [number, number, number] = [
            x0 + Math.floor(rng() * (x1 - x0)),
            y,
            z0 - Math.floor(rng() * 7) + 1,
          ];
          const free =
            world.getBlock(...at) === Block.AIR &&
            world.isSolidAt(at[0], y - 1, at[2]) &&
            !torches.some((t) => t[0] === at[0] && t[2] === at[2]);
          if (free) {
            world.setBlock(...at, Block.TORCH);
            torches.push(at);
          }
        }
        changes++;
      }
      // The player runs to and fro along the hall, with stops.
      if (Math.abs(goal - p.x) < 0.3) {
        if (rng() < 0.02) goal = x0 + rng() * (x1 - x0);
      } else p.x += Math.sign(goal - p.x) * 5.6 * (CREATURE_TICK_MS / 1000);
      sim.tick([p], site.view);
      bites += sim.strikes.count;
      if (sim.strikes.count > 0 && lit(p.x, p.y, p.z)) safeBites++;
      for (let i = 0; i < sim.count; i++) {
        const c = sim.creatures[i];
        let s = since.get(c.id);
        if (!s) since.set(c.id, (s = { litMs: 0, stoodMs: 0, x: c.x, z: c.z }));
        const inLight = c.state !== CreatureState.DYING && lit(c.x, c.y, c.z);
        const moved = Math.hypot(c.x - s.x, c.z - s.z) > 0.05;
        s.litMs = inLight ? s.litMs + CREATURE_TICK_MS : 0;
        s.stoodMs = inLight && !moved ? s.stoodMs + CREATURE_TICK_MS : 0;
        s.x = c.x;
        s.z = c.z;
        longestLit = Math.max(longestLit, s.litMs);
        longestStood = Math.max(longestStood, s.stoodMs);
      }
    }
    console.log(
      `dark hall, 10 min: ${changes} changes, ${bites} bites, longest in light ${longestLit} ms, stood ${longestStood} ms`,
    );
    expect(bites).toBeGreaterThan(50);
    expect(safeBites).toBe(0);
    expect(longestStood).toBeLessThanOrEqual(1000 / CREATURE_THINK_HZ);
    // On its way out of a new light it is through well before two seconds.
    expect(longestLit).toBeGreaterThan(0);
    expect(longestLit).toBeLessThanOrEqual(1500);
    expect(world.verifyLight()).toBe(0);
  });
});
