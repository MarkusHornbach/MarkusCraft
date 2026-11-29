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

/** Recorded once in Phase 9A1; changes only with an intended change of the looks. */
const CREATURE_ATLAS_CHECKSUM = 1453811774;

const atlas = paintCreatureAtlas();

describe('creature texture (Phase 9A1 AC5.1)', () => {
  it('is deterministic (recorded checksum)', () => {
    expect(creatureAtlasChecksum(paintCreatureAtlas())).toBe(creatureAtlasChecksum(atlas));
    expect(creatureAtlasChecksum(atlas)).toBe(CREATURE_ATLAS_CHECKSUM);
  });

  it('paints every face of every box opaque, inside the atlas, without overlaps of different shapes', () => {
    const owner = new Map<number, string>();
    for (const model of CREATURE_MODELS) {
      for (const b of model.boxes) {
        const shape = `${model.species}/${b.role}/${boxSize(b).join('x')}`;
        for (const face of BOX_FACES) {
          const r = boxFaceRect(b, face);
          expect(r.u + r.w).toBeLessThanOrEqual(atlas.size);
          expect(r.v + r.h).toBeLessThanOrEqual(atlas.size);
          for (let v = r.v; v < r.v + r.h; v++) {
            for (let u = r.u; u < r.u + r.w; u++) {
              const i = v * atlas.size + u;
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
