// Guide 1b: the tracker's extras: a build task's count text and the direction to its place. Pure.
import { GUIDE_NEAR } from '../game/config';
import { getBlockDef } from '../world/blocks';
import type { SiteCount } from '../story/buildSites';

const DIRECTIONS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

/** "NE 240" from the feet to a place (N is −z, as on the map); null within `GUIDE_NEAR` blocks. */
export function directionText(
  feet: { readonly x: number; readonly z: number },
  place: { readonly x: number; readonly z: number },
): string | null {
  const dx = place.x + 0.5 - feet.x;
  const dz = place.z + 0.5 - feet.z;
  const dist = Math.hypot(dx, dz);
  if (dist < GUIDE_NEAR) return null;
  const bearing = Math.atan2(dx, -dz);
  const index = (((Math.round(bearing / (Math.PI / 4)) % 8) + 8) % 8) as
    0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
  const shown = dist > 50 ? Math.round(dist / 10) * 10 : Math.round(dist);
  return `${DIRECTIONS[index]} ${shown}`;
}

/** "Planks 3 / 6": the block's name and the filled cells of a site. */
export function siteCountText(count: SiteCount): string {
  const name = getBlockDef(count.block).label;
  return `${name} ${count.filled} / ${count.total}`;
}

/**
 * The tracker's count part with a build task's count and a direction:
 * "· Planks 3 / 6 · NE 240". `base` is what the line shows without them ("–").
 */
export function trackerExtras(
  base: string,
  count: SiteCount | null,
  direction: string | null,
): string {
  let text = count ? `· ${siteCountText(count)}` : base;
  if (direction !== null) text += ` · ${direction}`;
  return text;
}
