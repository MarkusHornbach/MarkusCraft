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

/**
 * Phase 9C1: tile 25 (tuft block); 9D1: 26 (heartwood); Kit 1b: 27–29 (wardstones); 1c: 30–31
 * (signs); Story 2a: 32 (emberglass); Camp 1a: 33–34 (campfire stone and flame; tiles 0–32 are
 * unchanged: their checksum was 3879640843); Trial 1a: 35 (the plate; tiles 0–34 are unchanged:
 * their checksum was 890113449); Trial 1f: 36 (the slate; tiles 0–35 are unchanged: 3093623323); Trial
 * 1h: 37–38 (the keepers' lamps; tiles 0–36 are unchanged: 1424616045); Story 3 H5: 39–40 (the
 * lever; tiles 0–38 are unchanged: 2063221545); A1: 41 (the keyhole; tiles 0–40 are unchanged:
 * 1922359655).
 */
const TILES_CHECKSUM = 4055537837;
/**
 * Phase 9C1: raw and cooked meat, antler, tuft and the antler spear joined; 9D1: heartwood;
 * 9E1: the stone and iron swords and salve moss; Camp 1a: the campfire (without it the checksum
 * stays 1567416505); Story 3 H5: the Tor key, the last icon (without it 3094367993).
 */
const ICONS_CHECKSUM = 1502531262;

describe('texture checksums (Phase 9C1 AC3.3)', () => {
  it('pins every tile, in tile order', () => {
    let h = 0x811c9dc5;
    for (let tile = 0; tile < TILE_COUNT; tile++) h = fnv(paintTile(tile), h);
    expect(TILE_COUNT).toBe(42);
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
