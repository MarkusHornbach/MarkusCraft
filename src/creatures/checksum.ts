// Checksums of the camps of a world and of a simulation's creatures (determinism tests).
import type { Camp, CampPlanner } from './camps';
import type { CreatureSim } from './CreatureSim';

/** FNV-1a step over one 32-bit integer (four bytes). */
export function fnvInt(hash: number, value: number): number {
  let h = hash;
  let v = value | 0;
  for (let i = 0; i < 4; i++) {
    h ^= v & 0xff;
    h = Math.imul(h, 0x01000193);
    v >>>= 8;
  }
  return h >>> 0;
}

/** Hash of the camps in `camps` (the fields in a fixed order). */
export function hashCamps(camps: readonly Camp[], hash = 0x811c9dc5): number {
  let h = hash;
  for (const c of camps) {
    // Ids exceed 32 bits: hashed as two halves.
    h = fnvInt(h, c.id % 2 ** 32);
    h = fnvInt(h, Math.floor(c.id / 2 ** 32));
    h = fnvInt(h, c.x);
    h = fnvInt(h, c.z);
    h = fnvInt(h, c.species);
    h = fnvInt(h, c.ring);
    h = fnvInt(h, c.count);
  }
  return h;
}

/**
 * Checksum of the animal camps whose centre lies within `radius` (Chebyshev) of the spawn
 * (hostile camps have their own, `hostileCampChecksum`).
 */
export function campChecksum(planner: CampPlanner, radius = 256): number {
  const { x, z } = planner.spawn;
  const camps: Camp[] = [];
  planner.animalCampsIn(x - radius, z - radius, x + radius, z + radius, camps);
  return hashCamps(camps);
}

/** Checksum of the hostile camps (with their tier) within `radius` (Chebyshev) of the spawn. */
export function hostileCampChecksum(planner: CampPlanner, radius = 448): number {
  const { x, z } = planner.spawn;
  const camps: Camp[] = [];
  planner.hostile.campsIn(x - radius, z - radius, x + radius, z + radius, camps);
  let h = hashCamps(camps);
  for (const c of camps) h = fnvInt(h, c.tier);
  return h;
}

/** Checksum of the guard camps (with tier and floor) within `radius` (Chebyshev) of the spawn. */
export function guardCampChecksum(planner: CampPlanner, radius = 480): number {
  const { x, z } = planner.spawn;
  const camps: Camp[] = [];
  planner.guards.campsIn(x - radius, z - radius, x + radius, z + radius, camps);
  let h = hashCamps(camps);
  for (const c of camps) {
    h = fnvInt(h, c.tier);
    h = fnvInt(h, c.guard?.floorY ?? -1);
  }
  return h;
}

/**
 * Hash of every active creature (id, position rounded to 1e-3, yaw, state, health, hit
 * times; tier, target and fight timers since 9D), in id order:
 * the same seed, generator, blocks and player path give the same value.
 */
export function creatureChecksum(sim: CreatureSim): number {
  const active = sim.creatures.slice(0, sim.count).sort((a, b) => a.id - b.id);
  let h = fnvInt(0x811c9dc5, sim.count);
  for (const c of active) {
    h = fnvInt(h, c.id % 2 ** 32);
    h = fnvInt(h, Math.floor(c.id / 2 ** 32));
    h = fnvInt(h, Math.round(c.x * 1000));
    h = fnvInt(h, Math.round(c.y * 1000));
    h = fnvInt(h, Math.round(c.z * 1000));
    h = fnvInt(h, Math.round(c.yaw * 1000));
    h = fnvInt(h, c.state);
    // Phase 9 part C: health and the times of a hit.
    h = fnvInt(h, c.health);
    h = fnvInt(h, Math.round(c.hurtUntilMs));
    h = fnvInt(h, Math.round(c.dyingUntilMs));
    h = fnvInt(h, Math.round(c.panicUntilMs));
    // Phase 9 part D: the tier and the fight (target, state timers).
    h = fnvInt(h, c.tier);
    h = fnvInt(h, c.targetId);
    h = fnvInt(h, Math.round(c.stateUntilMs));
    h = fnvInt(h, Math.round(c.windupStartMs));
    h = fnvInt(h, c.health);
    // Phase 9 part E (only creatures with a lunge, so older pins stay): the aim, the
    // dash and the lunge's timers.
    // Balance 1: the camp's last wind-up (only once one happened, so older pins stay).
    const windup = sim.campLastWindupMs(c);
    if (Number.isFinite(windup)) h = fnvInt(h, Math.round(windup));
    if (c.fight.lunge) {
      h = fnvInt(h, Math.round(c.aimX * 1000));
      h = fnvInt(h, Math.round(c.aimZ * 1000));
      h = fnvInt(h, Math.round(c.dashLength * 1000));
      h = fnvInt(h, Math.round(c.telegraphStartMs));
      h = fnvInt(h, Math.round(c.dashStartMs));
      h = fnvInt(h, Math.round(c.dashEndMs));
      h = fnvInt(h, Math.round(c.lungeReadyMs));
    }
  }
  return h;
}
