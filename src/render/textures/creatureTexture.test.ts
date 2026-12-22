// Phase 9A1 AC5.1: the creature painter is deterministic, opaque where boxes are, and the
// two species look apart.
import { describe, expect, it } from 'vitest';
import {
  BOX_FACES,
  CREATURE_MODELS,
  boxFaceRect,
  boxSize,
  modelOf,
} from '../../creatures/creatureModel';
import { SPECIES, SpeciesId } from '../../creatures/species';
import {
  CREATURE_VIEW_H,
  CREATURE_VIEW_W,
  VIEW_SIDES,
  creatureAtlasChecksum,
  creatureView,
  paintCreatureAtlas,
} from './creatureTexture';

/**
 * Re-pinned in Trial 1d (the Murkling, appended in rows 256–287); changes
 * only with an intended change of the looks. The animals' rows keep 9A1's checksum, rows
 * 0–127 9D1's, rows 0–255 9E1's.
 */
const CREATURE_ATLAS_CHECKSUM = 3731001604;
const ROWS_256_CHECKSUM_9E1 = 2417277808;
const ROWS_128_CHECKSUM_9D1 = 1128885222;
const ANIMAL_ROWS_CHECKSUM_9A1 = 1453811774;

const atlas = paintCreatureAtlas();

describe('creature texture (Phase 9A1 AC5.1)', () => {
  it('is deterministic (recorded checksum)', () => {
    expect(creatureAtlasChecksum(paintCreatureAtlas())).toBe(creatureAtlasChecksum(atlas));
    expect(creatureAtlasChecksum(atlas)).toBe(CREATURE_ATLAS_CHECKSUM);
  });

  it('Phase 9D1 AC4.1: keeps the animals in rows 0–63 exactly as in 9A1', () => {
    const rows = atlas.pixels.subarray(0, atlas.width * 64 * 4);
    expect(creatureAtlasChecksum({ width: 64, height: 64, pixels: rows })).toBe(
      ANIMAL_ROWS_CHECKSUM_9A1,
    );
  });

  it('Phase 9E1 AC4.1: keeps rows 0–127 exactly as in 9D1', () => {
    const rows = atlas.pixels.subarray(0, atlas.width * 128 * 4);
    expect(creatureAtlasChecksum({ width: 64, height: 128, pixels: rows })).toBe(
      ROWS_128_CHECKSUM_9D1,
    );
  });

  it('Trial 1d: keeps rows 0–255 exactly as in 9E1', () => {
    const rows = atlas.pixels.subarray(0, atlas.width * 256 * 4);
    expect(creatureAtlasChecksum({ width: 64, height: 256, pixels: rows })).toBe(
      ROWS_256_CHECKSUM_9E1,
    );
  });

  it('Trial 1d: the Murkling is dark all over but for two pale eyes on its face', () => {
    const bright = (side: 'front' | 'back' | 'left'): number => {
      const view = creatureView(atlas, SpeciesId.MURKLING, side);
      let n = 0;
      for (let i = 0; i < view.length; i += 4) if (view[i + 3] === 255 && view[i] > 150) n++;
      return n;
    };
    // Two eyes of 2 × 3 texels, four pixels a texel.
    expect(bright('front')).toBe(2 * 6 * 4);
    expect(bright('back')).toBe(0);
    expect(bright('left')).toBe(0);
  });

  it('Phase 9E1: paints the two Cragkeeper tiers apart, with the seam in amber and red', () => {
    const front = (tier: number) => creatureView(atlas, SpeciesId.CRAGKEEPER, 'front', tier);
    const one = front(1);
    const two = front(2);
    let differ = 0;
    let amber = 0;
    let red = 0;
    for (let i = 0; i < one.length; i += 4) {
      if (Math.abs(one[i] - two[i]) > 30) differ++;
      if (one[i] > 200 && one[i + 1] > 140 && one[i + 2] < 80) amber++;
      if (two[i] > 180 && two[i + 1] < 70 && two[i + 2] < 60) red++;
    }
    expect(differ).toBeGreaterThan(200);
    expect(amber).toBeGreaterThan(0);
    expect(red).toBeGreaterThan(0);
  });

  it('Phase 9D1: paints the two Snarlstump tiers apart, with the eyes in amber and red', () => {
    const front = (tier: number) => creatureView(atlas, SpeciesId.SNARLSTUMP, 'front', tier);
    const one = front(1);
    const two = front(2);
    let differ = 0;
    let amber = 0;
    let red = 0;
    for (let i = 0; i < one.length; i += 4) {
      if (one[i + 3] !== two[i + 3]) differ++;
      else if (Math.abs(one[i] - two[i]) > 30) differ++;
      if (one[i] > 200 && one[i + 1] > 140 && one[i + 2] < 80) amber++;
      if (two[i] > 180 && two[i + 1] < 70 && two[i + 2] < 60) red++;
    }
    expect(differ).toBeGreaterThan(200);
    expect(amber).toBeGreaterThan(0);
    expect(red).toBeGreaterThan(0);
  });

  it('paints every face of every box opaque, inside the atlas, without overlaps of different shapes', () => {
    const owner = new Map<number, string>();
    for (const model of CREATURE_MODELS) {
      for (const b of model.boxes) {
        const shape = `${model.species}/${b.role}/${boxSize(b).join('x')}`;
        for (const face of BOX_FACES) {
          const r = boxFaceRect(b, face);
          expect(r.u + r.w).toBeLessThanOrEqual(atlas.width);
          expect(r.v + r.h).toBeLessThanOrEqual(atlas.height);
          for (let v = r.v; v < r.v + r.h; v++) {
            for (let u = r.u; u < r.u + r.w; u++) {
              const i = v * atlas.width + u;
              expect(atlas.pixels[i * 4 + 3]).toBe(255);
              const before = owner.get(i);
              // Boxes of the same size and role share their faces (the legs, the ears).
              const size = shape.slice(shape.lastIndexOf('/'));
              if (before !== undefined) expect(before.slice(before.lastIndexOf('/'))).toBe(size);
              owner.set(i, shape);
            }
          }
        }
      }
    }
  });

  it('has a model for every species, with whole-texel boxes', () => {
    for (const s of SPECIES) {
      const model = modelOf(s.id);
      expect(model).not.toBeNull();
      for (const b of model?.boxes ?? [])
        for (const n of boxSize(b)) expect(Number.isInteger(n)).toBe(true);
    }
    expect(modelOf(99)).toBeNull();
  });

  it('gives two clearly different silhouettes from every side', () => {
    /** Covered pixels and the height of the covered rows. */
    const measure = (species: number, side: (typeof VIEW_SIDES)[number]) => {
      const view = creatureView(atlas, species, side);
      let n = 0;
      let top = CREATURE_VIEW_H;
      for (let i = 3; i < view.length; i += 4) {
        if (view[i] !== 255) continue;
        n++;
        top = Math.min(top, Math.floor((i >> 2) / CREATURE_VIEW_W));
      }
      return { n, tall: CREATURE_VIEW_H - top };
    };
    for (const side of VIEW_SIDES) {
      const hop = measure(SpeciesId.TUFTHOP, side);
      const buck = measure(SpeciesId.BRAMBLEBUCK, side);
      expect(hop.n).toBeGreaterThan(50);
      expect(buck.n).toBeGreaterThan(hop.n);
      expect(buck.tall).toBeGreaterThan(hop.tall * 1.5);
    }
    expect(creatureView(atlas, 99, 'front').length).toBe(CREATURE_VIEW_W * CREATURE_VIEW_H * 4);
  });
});
