// Pinned checksums of the block tiles and the item icons (Phase 9C1 AC3.3): they change only
// with an intended change of a painter, which re-pins them and names it in its report.
import { describe, expect, it } from 'vitest';
import { TILE_COUNT } from '../../world/blocks';
import { ICON_ITEMS, paintItemIcon } from './itemIcons';
import { paintTile } from './tiles';

/** FNV-1a over bytes. */
function fnv(bytes: Uint8ClampedArray, hash = 0x811c9dc5): number {
  let h = hash;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Phase 9C1: tile 25 (tuft block); 9D1: 26 (heartwood); Kit 1b: 27–29 (wardstones); 1c: 30–31 (signs). */
const TILES_CHECKSUM = 3876898678;
/**
 * Phase 9C1: raw and cooked meat, antler, tuft and the antler spear joined; 9D1: heartwood;
 * 9E1: the stone and iron swords and salve moss.
 */
const ICONS_CHECKSUM = 1567416505;

describe('texture checksums (Phase 9C1 AC3.3)', () => {
  it('pins every tile, in tile order', () => {
    let h = 0x811c9dc5;
    for (let tile = 0; tile < TILE_COUNT; tile++) h = fnv(paintTile(tile), h);
    expect(TILE_COUNT).toBe(32);
    expect(h).toBe(TILES_CHECKSUM);
  });

  it('pins every painted item icon, in id order', () => {
    let h = 0x811c9dc5;
    for (const item of [...ICON_ITEMS].sort((a, b) => a - b)) {
      const px = paintItemIcon(item);
      if (px) h = fnv(px, h);
    }
    expect(h).toBe(ICONS_CHECKSUM);
  });
});
