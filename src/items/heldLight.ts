// The light an item gives in the hand (Polish 4a). Pure; render only, never stored light.
import { HELD_LIGHT_DROP } from '../game/config';
import { BLOCK_EMISSION } from '../world/blocks';

/**
 * The held light level (0 = none) of an item in the selected slot: a block that emits light
 * gives its emission minus `HELD_LIGHT_DROP`. Items that are no blocks (id 256 and up), and
 * an empty hand, give none. Rules, spawning, camps and the stored light never read this.
 */
export function heldLightLevel(item: number | null | undefined): number {
  if (item === null || item === undefined || item < 0 || item >= BLOCK_EMISSION.length) return 0;
  return Math.max(0, BLOCK_EMISSION[item] - HELD_LIGHT_DROP);
}
