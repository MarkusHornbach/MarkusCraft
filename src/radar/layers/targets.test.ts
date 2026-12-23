// Task target markers (Map 1b AC11.1): the camp the bot and the dev tools would choose.
import { describe, expect, it } from 'vitest';
import { MAP_TARGET_RADIUS } from '../../game/config';
import { campPlanner } from '../../creatures/camps';
import { nearestGuardCamp } from '../../guards/guardCamps';
import { ringOf } from '../../creatures/species';
import { getTask } from '../../progress/tables';
import { nearestHostileCamp } from '../../scenarios/devTools';
import { CAMP_SEEDS } from '../../testing/campWorlds';
import { TERRAIN_SHAPES, type WorldGen } from '../../world/generation/worldOptions';
import { speciesById } from '../../creatures/species';
import { TargetCache, implicitTarget, taskTarget } from './targets';
import { enOnlyText } from '../../text/text';

const speciesIsHostile = (id: number): boolean => speciesById(id)?.hostile === true;

const SNARLSTUMP_TASK = 27;
const CRAGKEEPER_TASK = 30;

function task(id: number) {
  const t = getTask(id);
  if (!t) throw new Error(`no task ${id}`);
  return t;
}

/** The goal bot's 12 worlds: four seeds on generator 4, flat, balanced and hilly. */
const BOT_WORLDS = CAMP_SEEDS.flatMap((seed) =>
  TERRAIN_SHAPES.map((terrain) => ({
    seed,
    gen: { version: 4, options: { terrain, trees: 'few' } } as WorldGen,
  })),
);

describe('task targets (Map 1b AC11.1)', () => {
  it('tasks 27 and 30 carry their map targets', () => {
    expect(task(SNARLSTUMP_TASK).mapTarget).toEqual({
      kind: 'hostileCamp',
      filter: { elementRing: 1 },
    });
    expect(task(CRAGKEEPER_TASK).mapTarget).toEqual({ kind: 'guardCamp' });
    expect(task(1).mapTarget).toBeUndefined();
  });

  it.each(BOT_WORLDS)(
    'seed $seed $gen.options.terrain: the camps the bot chooses from the spawn',
    ({ seed, gen }) => {
      const planner = campPlanner(seed, gen);
      const spawn = planner.spawn;
      const feet = { x: spawn.x + 0.5, z: spawn.z + 0.5 };
      // Task 27: the nearest natural Snarlstump camp (the dev tools' and the bot's rule), in ring 1.
      const camp = nearestHostileCamp(
        seed,
        gen,
        task(SNARLSTUMP_TASK).target,
        feet,
        MAP_TARGET_RADIUS,
      );
      expect(camp).not.toBeNull();
      expect(camp?.ring).toBe(1);
      const hostile = taskTarget(task(SNARLSTUMP_TASK), feet, planner);
      expect(hostile).toEqual({
        x: camp?.x,
        y: planner.terrain.heightAt(camp?.x ?? 0, camp?.z ?? 0) + 1,
        z: camp?.z,
      });
      // Task 30: the nearest guard camp's shaft, one above its collar.
      const guard = nearestGuardCamp(planner.guards, spawn.x, spawn.z, MAP_TARGET_RADIUS);
      expect(guard?.guard).toBeDefined();
      const shaft = guard ? planner.guards.shaftOf(guard) : null;
      expect(taskTarget(task(CRAGKEEPER_TASK), feet, planner)).toEqual({
        x: guard?.guard?.shaftX,
        y: (shaft?.top ?? NaN) + 1,
        z: guard?.guard?.shaftZ,
      });
    },
  );

  it('the ring filter skips camps beyond ring 1; no target kind, none in reach or no guards: null', () => {
    const gen: WorldGen = { version: 4, options: { terrain: 'balanced', trees: 'few' } };
    const planner = campPlanner(1337, gen);
    const { x, z } = planner.spawn;
    // Far out in ring 3: the nearest Snarlstump camp there lies in ring 3, the target in ring 1.
    const far = { x: x + 600.5, z: z + 0.5 };
    const nearest = nearestHostileCamp(
      1337,
      gen,
      task(SNARLSTUMP_TASK).target,
      far,
      MAP_TARGET_RADIUS,
    );
    expect(nearest?.ring).toBeGreaterThan(1);
    const target = taskTarget(task(SNARLSTUMP_TASK), far, planner);
    expect(target).not.toBeNull();
    if (target) expect(ringOf(Math.hypot(target.x - x, target.z - z))).toBe(1);
    expect(taskTarget(task(1), far, planner)).toBeNull();
    expect(taskTarget(task(SNARLSTUMP_TASK), { x: x + 0.5, z: z + 0.5 }, planner, 100)).toBeNull();
    const v3 = campPlanner(1337, { version: 3, options: { terrain: 'balanced', trees: 'few' } });
    expect(taskTarget(task(CRAGKEEPER_TASK), { x: x + 0.5, z: z + 0.5 }, v3)).toBeNull();
  });

  it('the cache searches once per 16-block square, from its centre', () => {
    const gen: WorldGen = { version: 4, options: { terrain: 'balanced', trees: 'few' } };
    const planner = campPlanner(42, gen);
    const cache = new TargetCache();
    const t = task(SNARLSTUMP_TASK);
    const sx = Math.floor(planner.spawn.x / 16) * 16;
    const sz = Math.floor(planner.spawn.z / 16) * 16;
    const a = cache.get(t, { x: sx + 1, z: sz + 1 }, planner);
    expect(cache.get(t, { x: sx + 15, z: sz + 14 }, planner)).toBe(a);
    expect(a).toEqual(taskTarget(t, { x: sx + 8, z: sz + 8 }, planner));
    expect(cache.get(null, { x: sx, z: sz }, planner)).toBeNull();
    expect(cache.get(task(1), { x: sx, z: sz }, planner)).toBeNull();
  });
});

describe('Guide 1b AC4.1 huntCamp and buildSite', () => {
  const gen: WorldGen = { version: 4, options: { terrain: 'balanced', trees: 'few' } };
  const hunt = (species: number) => ({
    id: 5000,
    chapter: 1,
    label: enOnlyText('Hunt'),
    type: 'hunt' as const,
    target: species,
    count: 1,
    xp: 1,
    mapTarget: { kind: 'huntCamp' as const },
  });

  it('finds the nearest natural camp of the species, also far away', () => {
    const planner = campPlanner(CAMP_SEEDS[0], gen);
    const near: import('../../creatures/camps').Camp[] = [];
    const f = { x: planner.spawn.x, z: planner.spawn.z };
    planner.campsIn(f.x - 512, f.z - 512, f.x + 512, f.z + 512, near);
    const animals = near.filter((c) => !speciesIsHostile(c.species));
    expect(animals.length).toBeGreaterThan(0);
    const species = animals[0].species;
    const got = taskTarget(hunt(species), f, planner);
    const best = near
      .filter((c) => c.species === species)
      .sort(
        (a, b) => (a.x - f.x) ** 2 + (a.z - f.z) ** 2 - ((b.x - f.x) ** 2 + (b.z - f.z) ** 2),
      )[0];
    expect(got).toEqual({
      x: best.x,
      y: planner.terrain.heightAt(best.x, best.z) + 1,
      z: best.z,
    });
  });

  it('prefers a story camp that holds when it is nearer', () => {
    const planner = campPlanner(CAMP_SEEDS[0], gen);
    const f = { x: planner.spawn.x, z: planner.spawn.z };
    const species = 1;
    const story = [{ x: f.x + 3, z: f.z + 3, species }];
    const got = taskTarget(hunt(species), f, planner, undefined, { storyCamps: story });
    expect(got?.x).toBe(f.x + 3);
    expect(got?.z).toBe(f.z + 3);
    // Another species' story camp is ignored.
    const other = taskTarget(hunt(species), f, planner, undefined, {
      storyCamps: [{ x: f.x + 3, z: f.z + 3, species: species + 100 }],
    });
    expect(other?.x).not.toBe(f.x + 3);
  });

  it('buildSite is the nearest empty socket; none when none is left', () => {
    const planner = campPlanner(CAMP_SEEDS[0], gen);
    const site = {
      ...hunt(1),
      type: 'flag' as const,
      mapTarget: { kind: 'buildSite' as const },
    };
    const sockets = [
      { x: 30, y: 60, z: 0 },
      { x: 10, y: 61, z: 0 },
    ];
    expect(taskTarget(site, { x: 0, z: 0 }, planner, undefined, { sockets })).toEqual(sockets[1]);
    expect(taskTarget(site, { x: 0, z: 0 }, planner, undefined, { sockets: [] })).toBeNull();
    const cache = new TargetCache();
    expect(cache.get(site, { x: 0, z: 0 }, planner, { sockets })).toEqual(sockets[1]);
    expect(cache.get(site, { x: 0, z: 0 }, planner, { sockets: [sockets[0]] })).toEqual(sockets[0]);
  });

  it('implicit targets: story worlds only, explicit ones stay', () => {
    const h = { ...hunt(1), mapTarget: undefined };
    expect(implicitTarget(h, true, false, false)).toEqual({ kind: 'huntCamp' });
    expect(implicitTarget(h, false, false, false)).toBeNull();
    expect(implicitTarget(hunt(1), true, false, false)).toBeNull();
    const build = { ...h, type: 'flag' as const };
    expect(implicitTarget(build, true, true, false)).toEqual({ kind: 'buildSite' });
    expect(implicitTarget(build, true, true, true)).toBeNull();
    expect(implicitTarget(build, true, false, false)).toBeNull();
  });
});
