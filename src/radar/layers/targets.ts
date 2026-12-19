// Task target markers (Map 1b, plan 6.13): where the map points while a task with a
// `mapTarget` is tracked, worked out from the world's camp planner without blocks.
import { MAP_TARGET_RADIUS } from '../../game/config';
import type { Camp, CampPlanner } from '../../creatures/camps';
import { speciesById } from '../../creatures/species';
import { nearestGuardCamp } from '../../guards/guardCamps';
import type { MapTarget, Task } from '../../progress/tables';

export interface TargetCell {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Guide 1b: what the target kinds of story worlds also look at. */
export interface TargetExtras {
  /** The story camps that hold now (`huntCamp`). */
  readonly storyCamps?: readonly {
    readonly x: number;
    readonly z: number;
    readonly species: number;
  }[];
  /** The empty sockets of the task's building site (`buildSite`). */
  readonly sockets?: readonly TargetCell[];
}

/**
 * The implicit target of a tracked task in a story world (Guide 1b): a hunt gets `huntCamp`,
 * a build task without a task-bound mark gets `buildSite`; an explicit `mapTarget` stays.
 * `null`: the task keeps what it has. Never used outside story worlds.
 */
export function implicitTarget(
  task: Task,
  storyWorld: boolean,
  hasSite: boolean,
  hasBoundMark: boolean,
): MapTarget | null {
  if (!storyWorld || task.mapTarget) return null;
  if (task.type === 'hunt') return { kind: 'huntCamp' };
  if (hasSite && !hasBoundMark) return { kind: 'buildSite' };
  return null;
}

/**
 * The target of `task` for feet at (x, z), or null (no `mapTarget`, or none within
 * `radius`). `hostileCamp`: the nearest natural camp of the task's species by horizontal
 * distance from the feet to the camp's centre cell, ties by id, in a ring at most the
 * filter's; at one above the surface of its centre. `guardCamp`: the nearest guard camp's
 * shaft (`nearestGuardCamp`), at one above its collar.
 */
export function taskTarget(
  task: Task,
  feet: { readonly x: number; readonly z: number },
  planner: CampPlanner,
  radius = MAP_TARGET_RADIUS,
  extras: TargetExtras = {},
): TargetCell | null {
  const target = task.mapTarget;
  if (!target) return null;
  const x = Math.floor(feet.x);
  const z = Math.floor(feet.z);
  if (target.kind === 'buildSite') {
    let best: TargetCell | null = null;
    let bestD2 = 0;
    for (const c of extras.sockets ?? []) {
      const d2 = (c.x - x) ** 2 + (c.z - z) ** 2;
      if (d2 > radius * radius) continue;
      if (best === null || d2 < bestD2) {
        best = c;
        bestD2 = d2;
      }
    }
    return best;
  }
  if (target.kind === 'huntCamp') {
    const near: Camp[] = [];
    planner.campsIn(x - radius, z - radius, x + radius, z + radius, near);
    let best: { x: number; z: number; id: number } | null = null;
    let bestD2 = 0;
    const consider = (cx: number, cz: number, id: number): void => {
      const d2 = (cx - x) ** 2 + (cz - z) ** 2;
      if (d2 > radius * radius) return;
      if (best === null || d2 < bestD2 || (d2 === bestD2 && id < best.id)) {
        best = { x: cx, z: cz, id };
        bestD2 = d2;
      }
    };
    for (const c of near) if (c.species === task.target) consider(c.x, c.z, c.id);
    for (const c of extras.storyCamps ?? []) {
      if (c.species === task.target) consider(c.x, c.z, Number.MAX_SAFE_INTEGER);
    }
    if (!best) return null;
    const hit: { x: number; z: number } = best;
    return { x: hit.x, y: planner.terrain.heightAt(hit.x, hit.z) + 1, z: hit.z };
  }
  if (target.kind === 'guardCamp') {
    const camp = nearestGuardCamp(planner.guards, x, z, radius);
    if (!camp?.guard) return null;
    const shaft = planner.guards.shaftOf(camp);
    const sx = camp.guard.shaftX;
    const sz = camp.guard.shaftZ;
    const top = shaft ? shaft.top : planner.terrain.heightAt(sx, sz);
    return { x: sx, y: top + 1, z: sz };
  }
  const near: Camp[] = [];
  planner.hostile.campsIn(x - radius, z - radius, x + radius, z + radius, near);
  let best: Camp | null = null;
  let bestD2 = 0;
  for (const c of near) {
    if (c.species !== task.target || speciesById(c.species)?.hostile !== true) continue;
    if (target.filter && c.ring > target.filter.elementRing) continue;
    const d2 = (c.x - x) ** 2 + (c.z - z) ** 2;
    if (d2 > radius * radius) continue;
    if (best === null || d2 < bestD2 || (d2 === bestD2 && c.id < best.id)) {
      best = c;
      bestD2 = d2;
    }
  }
  if (!best) return null;
  return { x: best.x, y: planner.terrain.heightAt(best.x, best.z) + 1, z: best.z };
}

/** Feet cells per side of the cache's square: the target is found again only past it. */
export const TARGET_CACHE_CELL = 16;

/**
 * `taskTarget` cached per (task, feet cell / 16, planner), searched from that square's centre: the search walks up to 1 024 ×
 * 1 024 blocks of camp cells, which a step must not repeat. One entry; a new key replaces it.
 */
export class TargetCache {
  private key = '';
  private planner: CampPlanner | null = null;
  private value: TargetCell | null = null;
  private camps: TargetExtras['storyCamps'] = undefined;

  get(
    task: Task | null,
    feet: { readonly x: number; readonly z: number },
    planner: CampPlanner,
    extras: TargetExtras = {},
  ): TargetCell | null {
    if (!task?.mapTarget) return null;
    // A site's sockets change with every block: nearest of a short list, never cached.
    if (task.mapTarget.kind === 'buildSite')
      return taskTarget(task, feet, planner, undefined, extras);
    const bx = Math.floor(feet.x / TARGET_CACHE_CELL);
    const bz = Math.floor(feet.z / TARGET_CACHE_CELL);
    const key = `${task.id}:${bx}:${bz}`;
    if (key !== this.key || planner !== this.planner || extras.storyCamps !== this.camps) {
      this.key = key;
      this.planner = planner;
      this.camps = extras.storyCamps;
      // From the square's centre, so the answer depends on the square, not on the way in.
      const half = TARGET_CACHE_CELL / 2;
      this.value = taskTarget(
        task,
        { x: bx * TARGET_CACHE_CELL + half, z: bz * TARGET_CACHE_CELL + half },
        planner,
        MAP_TARGET_RADIUS,
        extras,
      );
    }
    return this.value;
  }
}
