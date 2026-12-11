// Test helper: a rig with three joined guests and a pose walking a circle.
import { expect } from 'vitest';
import { Rig } from './netRig';

/** A rig with three joined guests, all four players next to the start point. */
export async function fourPlayers(options: { minDelayMs?: number; maxDelayMs?: number } = {}) {
  const rig = new Rig({ minDelayMs: options.minDelayMs ?? 0, maxDelayMs: options.maxDelayMs ?? 0 });
  // Lit around every edit, as the game's chunks are (an edit next to a chunk that is not
  // lit lights it afresh).
  for (let cz = -3; cz <= 3; cz++) for (let cx = -3; cx <= 3; cx++) rig.world.generate(cx, cz);
  for (let cz = -2; cz <= 2; cz++) for (let cx = -2; cx <= 2; cx++) rig.world.light(cx, cz);
  await rig.open();
  for (let i = 0; i < 3; i++) expect(await rig.join(rig.guest())).toBeNull();
  return rig;
}

/** The pose of player `i` (0 the host) walking a circle at time `t` (ms). */
export function circlePose(base: { x: number; y: number; z: number }, i: number, t: number) {
  const a = t / 1000 + (i * Math.PI) / 2;
  return {
    x: base.x + Math.cos(a) * (1.5 + i),
    y: base.y,
    z: base.z + Math.sin(a) * (1.5 + i),
    yaw: a,
    pitch: 0.1 * i,
  };
}
