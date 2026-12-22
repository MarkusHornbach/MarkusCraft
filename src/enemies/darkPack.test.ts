// Trial 1d: the Murklings of the dark hall: where they stand, when they bite, what a light does.
import { beforeAll, describe, expect, it } from 'vitest';
import { createPlayerRecord } from '../actions/playerRecord';
import { LocalSession, SOLO_PLAYER } from '../actions/Session';
import { type DarkSite, darkSim, darkSite } from '../combat/darkRun';
import { CreatureState, type Creature, type PlayerPoint } from '../creatures/brain';
import { type Camp, campPlanner } from '../creatures/camps';
import { CREATURE_TICK_MS, CreatureSim } from '../creatures/CreatureSim';
import { SpeciesId } from '../creatures/species';
import {
  MURKLING_AWAKE_MAX,
  MURKLING_BITE,
  MURKLING_BITE_EVERY_MS,
  MURKLING_BITERS,
  MURKLING_LIGHT_GAP,
  MURKLING_RESPAWN_MS,
} from '../game/config';
import { hitDamageOf } from '../hunting/attack';
import { simReader } from '../hunting/simReader';
import { Item } from '../items/items';
import { KIT_BODY } from '../story/testStories';
import { Block } from '../world/blocks';
import { safeLight } from './safeLight';

let site: DarkSite;
beforeAll(() => {
  site = darkSite();
});

/** A player at a cell's centre, and `s` seconds of the sim with it. */
const at = (x: number, z = site.lights[0][2]): PlayerPoint => ({
  x: x + 0.5,
  y: site.lights[0][1],
  z: z + 0.5,
  id: SOLO_PLAYER,
  target: true,
});
const run = (sim: CreatureSim, p: PlayerPoint, s: number, each?: () => void): void => {
  for (let i = 0; i < (s * 1000) / CREATURE_TICK_MS; i++) {
    sim.tick([p], site.view);
    each?.();
  }
};
const active = (sim: CreatureSim): Creature[] => sim.creatures.slice(0, sim.count);
const lit = (c: { x: number; y: number; z: number }): boolean =>
  safeLight(
    site.world.getLight(Math.floor(c.x), Math.floor(c.y + 1e-6), Math.floor(c.z)) ?? 0,
    true,
  );
/** The middle of the longest dark run (between the third and the last light). */
const deep = (): number => (site.lights[2][0] + site.lights[3][0]) >> 1;

describe('Trial 1d: Murklings in the dark hall', () => {
  it('six are awake; with the player in the light every one stays 4 blocks from it', () => {
    const sim = darkSim(site);
    const p = at(site.lights[1][0]);
    run(sim, p, 3);
    expect(active(sim)).toHaveLength(MURKLING_AWAKE_MAX);
    expect(active(sim).every((c) => c.species.id === SpeciesId.MURKLING)).toBe(true);
    const [, y, z0] = site.lights[0];
    run(sim, p, 5, () => {
      for (const c of active(sim)) {
        for (let x = Math.floor(c.x) - 4; x <= Math.floor(c.x) + 4; x++) {
          for (let z = z0 - 1; z <= z0 + 1; z++) {
            if (!lit({ x, y, z })) continue;
            const d = Math.hypot(x + 0.5 - c.x, z + 0.5 - c.z);
            // Its cell keeps the distance; within it, it may stand off the middle.
            expect(d).toBeGreaterThanOrEqual(MURKLING_LIGHT_GAP - 0.75);
          }
        }
      }
    });
    expect(sim.stats.strikes).toBe(0);
  });

  it('bites half a second after the step into the dark, then once each half second, two by turns', () => {
    const sim = darkSim(site);
    const p = at(site.lights[2][0]);
    run(sim, p, 3);
    const x = deep();
    p.x = x + 0.5;
    const start = sim.nowMs;
    const bites: number[] = [];
    run(sim, p, 6, () => {
      for (let i = 0; i < sim.strikes.count; i++) {
        expect(sim.strikes.items[i].damage).toBe(MURKLING_BITE);
        bites.push(sim.nowMs - start);
      }
      const biting = active(sim).filter(
        (c) => c.state === CreatureState.WINDUP || c.state === CreatureState.RECOVER,
      );
      expect(biting.length).toBeLessThanOrEqual(MURKLING_BITERS);
    });
    expect(bites[0]).toBeGreaterThanOrEqual(MURKLING_BITE_EVERY_MS);
    expect(bites[0]).toBeLessThanOrEqual(MURKLING_BITE_EVERY_MS + 2 * CREATURE_TICK_MS);
    for (let i = 1; i < bites.length; i++) {
      expect(bites[i] - bites[i - 1]).toBeGreaterThanOrEqual(MURKLING_BITE_EVERY_MS);
    }
    expect(bites.length).toBeGreaterThanOrEqual(10);
    // Back in the light: at once no bite, and they go.
    p.x = site.lights[2][0] + 0.5;
    const before = sim.stats.strikes;
    run(sim, p, 3);
    expect(sim.stats.strikes).toBe(before);
    expect(active(sim).every((c) => c.state === CreatureState.IDLE)).toBe(true);
  });

  it('two cuts of stone or one of iron kill; no push, no drop; back after 20 s', () => {
    expect(hitDamageOf(Item.STONE_SWORD, SpeciesId.MURKLING) * 2).toBeGreaterThanOrEqual(8);
    expect(hitDamageOf(Item.STONE_SWORD, SpeciesId.MURKLING)).toBeLessThan(8);
    expect(hitDamageOf(Item.IRON_SWORD, SpeciesId.MURKLING)).toBeGreaterThanOrEqual(8);
    const sim = darkSim(site);
    const p = at(site.lights[1][0]);
    run(sim, p, 3);
    const [c] = active(sim);
    const { id, x } = c;
    sim.applyHit(id, { damage: 6, killed: false, fromX: p.x, fromZ: p.z, by: 0 });
    expect(c.health).toBe(2);
    expect([c.x, c.knocked]).toEqual([x, false]);
    sim.applyHit(id, { damage: 6, killed: true, fromX: p.x, fromZ: p.z, by: 0 });
    run(sim, p, MURKLING_RESPAWN_MS / 1000 - 1);
    expect(sim.get(id)).toBeNull();
    expect(sim.count).toBe(MURKLING_AWAKE_MAX - 1);
    run(sim, p, 4);
    expect(sim.get(id)?.health).toBe(8);
  });

  it('AC4.4: no strike out of safe light reaches one, however near; out of the dark it does', () => {
    const sim = darkSim(site);
    const p = at(site.lights[1][0]);
    run(sim, p, 3);
    const answers: string[] = [];
    let clock = 0;
    const session = new LocalSession(
      {
        world: { getBlock: (x, y, z) => site.world.getBlock(x, y, z), setBlock: () => false },
        mode: 'gathering',
        pose: () => p,
        nowMs: () => (clock += 5000),
        creatures: () => sim,
      },
      createPlayerRecord('gathering'),
      {
        onBlocks: () => {},
        onPlayer: () => {},
        onResult: (_a, r) => answers.push(r.ok ? 'hit' : r.reason),
      },
    );
    const [c] = active(sim);
    // Drawn right to the edge of the light, as a test only: the player in the last lit cell.
    const edge = site.lights[1][0] + 5;
    p.x = edge + 0.9;
    c.x = edge + 1.4;
    c.z = p.z;
    expect(lit(p)).toBe(true);
    expect(lit(c)).toBe(false);
    session.submit({ kind: 'hit', creature: c.id });
    p.x = edge + 1.1;
    expect(lit(p)).toBe(false);
    session.submit({ kind: 'hit', creature: c.id });
    expect(answers).toEqual(['reach', 'hit']);
    expect(
      simReader(sim)
        .get(c.id)
        ?.shelters?.({ ...p, x: edge + 0.5 }),
    ).toBe(true);
  });

  it('AC4.5: between two lights without room for the distance there is none', () => {
    const own = darkSite();
    // The niche beside the shortest run walled up: 4 dark cells between two lights are left.
    const [x0, y, z] = own.lights[0];
    for (let x = x0 + 7; x <= x0 + 8; x++) {
      for (let dz = -6; dz <= -2; dz++) {
        for (let dy = 0; dy <= 2; dy++) own.world.setBlock(x, y + dy, z + dz, Block.STONE);
      }
    }
    const sim = darkSim(own);
    const p: PlayerPoint = { x: x0 + 0.5, y, z: z + 0.5, id: 0, target: true };
    let strikes = 0;
    for (let i = 0; i < 400; i++) {
      // Three seconds in the light, then to and fro over the dark steps.
      if (i > 60) p.x = x0 + 5.5 + ((i * 0.2) % 6);
      sim.tick([p], own.view);
      strikes += sim.strikes.count;
      for (const c of active(sim)) {
        const between = c.x > x0 && c.x < own.lights[1][0] && c.z > z - 2 && c.z < z + 2;
        expect(between).toBe(false);
      }
    }
    expect(strikes).toBe(0);
    expect(own.world.verifyLight()).toBe(0);
  });

  it('flees a new light: nobody is left in it after a second and a half, and none comes back', () => {
    const own = darkSite();
    const sim = darkSim(own);
    const [x3, y, z] = own.lights[2];
    const p: PlayerPoint = { x: x3 + 0.5, y, z: z + 0.5, id: 0, target: true };
    const tick = (s: number): void => {
      for (let i = 0; i < s * 20; i++) sim.tick([p], own.view);
    };
    tick(4);
    const x = (x3 + own.lights[3][0]) >> 1;
    const near = (): number =>
      active(sim).filter((c) => Math.abs(c.x - x) + Math.abs(c.z - z) < 6).length;
    expect(near()).toBeGreaterThan(0);
    own.world.setBlock(x, y, z, Block.TORCH);
    // They run: a tick later they are still there and on their way.
    tick(0.05);
    expect(active(sim).some((c) => c.state === CreatureState.FLEE)).toBe(true);
    tick(1.5);
    expect(near()).toBe(0);
    tick(5);
    expect(near()).toBe(0);
    expect(own.world.verifyLight()).toBe(0);
  });

  it('by night sky light is no safe light: the doorway is dark then', () => {
    const sim = darkSim(site);
    const door = at(site.lights[0][0] - 2);
    run(sim, door, 1);
    expect(sim.darkAt(door)).toBe(false);
    sim.setTime(0.75);
    run(sim, door, 1);
    // The torch lights the doorway too; without it only the sky did.
    expect(sim.darkAt(door)).toBe(false);
    const own = darkSite();
    own.world.setBlock(own.lights[0][0], own.lights[0][1], own.lights[0][2] + 1, Block.AIR);
    const other = darkSim(own);
    const tick = (): void => {
      for (let i = 0; i < 20; i++) other.tick([door], own.view);
    };
    tick();
    expect(other.darkAt(door)).toBe(false);
    other.setTime(0.75);
    tick();
    expect(other.darkAt(door)).toBe(true);
  });

  it('AC4.6: a story without `dark`, and every world of its own, has none', () => {
    const planner = campPlanner(KIT_BODY.seed, {
      version: 5,
      story: KIT_BODY.id,
      base: KIT_BODY.base,
    });
    const sim = new CreatureSim(planner);
    sim.setDarkAreas([]);
    expect(sim.camps()).toEqual([]);
    // Neither the animals' grid nor the hostile one ever picks the species.
    const wild = campPlanner(1337, { version: 4, options: { terrain: 'balanced', trees: 'few' } });
    const camps: Camp[] = [];
    wild.campsIn(-600, -600, 600, 600, camps);
    expect(camps.length).toBeGreaterThan(20);
    expect(camps.some((c) => c.species === SpeciesId.MURKLING)).toBe(false);
  });

  it('works the grid out only after a change of blocks or light', () => {
    const own = darkSite();
    const sim = darkSim(own);
    const p: PlayerPoint = {
      x: own.lights[0][0] + 0.5,
      y: own.lights[0][1],
      z: own.lights[0][2] + 0.5,
    };
    for (let i = 0; i < 100; i++) sim.tick([p], own.view);
    const [pack] = sim.darkPacks();
    expect(pack.rebuilds).toBe(1);
    own.world.setBlock(own.lights[1][0], own.lights[1][1], own.lights[1][2], Block.TORCH);
    for (let i = 0; i < 100; i++) sim.tick([p], own.view);
    expect(pack.rebuilds).toBe(2);
  });
});
