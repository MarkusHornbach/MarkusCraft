// Old walls in a fight (Story 3 B4): what stands behind a block is out of the hand's way, and how a player walks round it. Pure.
import { type CreatureGround, inGround } from '../creatures/ground';
import type { CreatureBox } from '../hunting/attack';
import { BLOCK_SOLID } from '../world/blocks';
import { raycast } from '../world/raycast';

type GetBlock = (x: number, y: number, z: number) => number;

/** Where on a creature's middle line one aims: high, at half its height, low. */
const AIMS = [0.9, 0.5, 0.15] as const;

/** Whether a block lies before every part of a creature that an eye could aim at. */
export function isCovered(
  getBlock: GetBlock,
  eye: { readonly x: number; readonly y: number; readonly z: number },
  box: CreatureBox,
): boolean {
  return AIMS.every((part) => {
    const [dx, dy, dz] = [box.x - eye.x, box.y + box.height * part - eye.y, box.z - eye.z];
    return raycast(getBlock, eye.x, eye.y, eye.z, dx, dy, dz, Math.hypot(dx, dy, dz)) !== null;
  });
}

/**
 * The middle of the next cell on the shortest way over a flat ground to (tx, tz), or null
 * without one: the way a player takes who has lost sight of a foe.
 */
export function stepRound(
  getBlock: GetBlock,
  ground: CreatureGround,
  from: { readonly x: number; readonly y: number; readonly z: number },
  tx: number,
  tz: number,
): { x: number; z: number } | null {
  const y = Math.floor(from.y + 1e-6);
  const free = (x: number, z: number): boolean =>
    inGround(ground, x, y, z) &&
    BLOCK_SOLID[getBlock(x, y, z)] !== 1 &&
    BLOCK_SOLID[getBlock(x, y + 1, z)] !== 1;
  const [sx, sz] = [Math.floor(from.x), Math.floor(from.z)];
  // From the goal, so that the first cell beside the start is the step.
  const queue: [number, number][] = [[Math.floor(tx), Math.floor(tz)]];
  const seen = new Set<string>([queue[0].join()]);
  for (let i = 0; i < queue.length; i++) {
    const [x, z] = queue[i];
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const [nx, nz] = [x + dx, z + dz];
      if (nx === sx && nz === sz) return { x: x + 0.5, z: z + 0.5 };
      if (seen.has(`${nx},${nz}`) || !free(nx, nz)) continue;
      seen.add(`${nx},${nz}`);
      queue.push([nx, nz]);
    }
  }
  return null;
}
