// The creatures' texture (Phase 9A1): a pure painter that writes both species into one RGBA
// atlas, seeded and shaded with noise, plus a still orthographic view for the sheet. No canvas.
import { TEXTURE_SEED } from '../../game/config';
import {
  BOX_FACES,
  type BoxFace,
  CREATURE_ATLAS_SIZE,
  CREATURE_MODELS,
  type CreatureModel,
  type ModelBox,
  Role,
  boxFaceCorners,
  boxFaceRect,
  modelOf,
} from '../../creatures/creatureModel';
import { SpeciesId } from '../../creatures/species';
import { deriveSeed, hash2 } from '../../util/rng';

type Rgb = readonly [number, number, number];

export interface CreatureAtlas {
  size: number;
  /** RGBA, row 0 at the top; every texel a box uses is opaque. */
  pixels: Uint8ClampedArray;
}

const SALT_CREATURE_TEXTURE = 0xc7ea;

// Tufthop: cream fur, a lighter belly, dark ear tufts, a pale tail puff.
const CREAM: Rgb = [228, 211, 172];
const CREAM_LIGHT: Rgb = [244, 234, 210];
const CREAM_SHADOW: Rgb = [196, 176, 138];
const TUFT: Rgb = [62, 50, 44];
const EAR_INNER: Rgb = [214, 160, 150];
const EYE: Rgb = [30, 24, 26];
const NOSE: Rgb = [190, 110, 110];
// Bramblebuck: bark-brown sides, a moss-green back, dark legs, twig antlers with leaves.
const BARK: Rgb = [124, 98, 74];
const BARK_DARK: Rgb = [84, 64, 50];
const MOSS: Rgb = [92, 124, 60];
const MOSS_DARK: Rgb = [66, 96, 46];
const HOOF: Rgb = [46, 38, 34];
const TWIG: Rgb = [104, 80, 56];
const LEAF: Rgb = [96, 152, 64];
const SNOUT: Rgb = [164, 138, 110];
const PALE: Rgb = [226, 214, 196];

/** Colour of one texel of a box's face; `s`, `t` from the face's top left as seen from outside. */
function texelColor(
  species: number,
  b: ModelBox,
  face: BoxFace,
  s: number,
  t: number,
  w: number,
  h: number,
): Rgb {
  if (species === SpeciesId.TUFTHOP) {
    switch (b.role) {
      case Role.EAR:
        if (t < 2) return TUFT;
        return face === 'front' && s === 0 && t > 2 ? EAR_INNER : CREAM;
      case Role.HEAD:
        if (face === 'front') {
          if (t === 1 && (s === 1 || s === w - 2)) return EYE;
          if (t === 3 && (s === (w >> 1) - 1 || s === w >> 1)) return NOSE;
        }
        // Seen from outside, the left face starts at the front, the right face at the back.
        if (t === 1 && ((face === 'left' && s === 1) || (face === 'right' && s === w - 2))) {
          return EYE;
        }
        return face === 'bottom' ? CREAM_LIGHT : CREAM;
      case Role.TAIL:
        return PALE;
      case Role.BODY:
        if (face === 'bottom') return CREAM_LIGHT;
        if (face === 'top') return CREAM;
        return t >= h - 2 ? CREAM_LIGHT : CREAM;
      default:
        return CREAM_SHADOW;
    }
  }
  switch (b.role) {
    case Role.BODY:
      if (face === 'top') return (s + t) % 5 === 0 ? MOSS_DARK : MOSS;
      if (face === 'bottom') return PALE;
      // The moss reaches down the upper part of the sides, unevenly.
      if (t < 2 || (t === 2 && (s * 7) % 3 === 0)) return MOSS;
      return BARK;
    case Role.LEG_FL:
    case Role.LEG_FR:
    case Role.LEG_BL:
    case Role.LEG_BR:
      return t >= h - 2 ? HOOF : BARK_DARK;
    case Role.NECK:
      return face === 'front' ? PALE : BARK;
    case Role.HEAD:
      if ((face === 'left' || face === 'right') && t === 1) {
        // The eye sits near the back of the head on each side.
        if ((face === 'left' && s === w - 2) || (face === 'right' && s === 1)) return EYE;
      }
      if (face === 'front') return t === h - 2 && s > 0 && s < w - 1 ? EYE : SNOUT;
      return face === 'top' ? BARK_DARK : BARK;
    case Role.ANTLER: {
      const [bw, bh] = [b.hi[0] - b.lo[0], b.hi[1] - b.lo[1]];
      // A beam's top and a twig's outer end carry leaves.
      if (bh > 1 && t === 0) return LEAF;
      if (bw > 1 && face === 'top' && (s === 0 || s === w - 1)) return LEAF;
      if (bw > 1 && (face === 'left' || face === 'right')) return LEAF;
      return TWIG;
    }
    case Role.TAIL:
      return PALE;
    default:
      return BARK;
  }
}

/** Paints both species into one atlas; the same every time (seeded, no randomness of its own). */
export function paintCreatureAtlas(): CreatureAtlas {
  const size = CREATURE_ATLAS_SIZE;
  const pixels = new Uint8ClampedArray(size * size * 4);
  const seed = deriveSeed(TEXTURE_SEED, SALT_CREATURE_TEXTURE);
  for (const model of CREATURE_MODELS) {
    for (const b of model.boxes) {
      for (const face of BOX_FACES) {
        const r = boxFaceRect(b, face);
        for (let t = 0; t < r.h; t++) {
          for (let s = 0; s < r.w; s++) {
            const u = r.u + s;
            const v = r.v + t;
            const [cr, cg, cb] = texelColor(model.species, b, face, s, t, r.w, r.h);
            // Noise shading per texel, so no colour is flat.
            const n = ((hash2(seed, u, v) & 0xff) / 255 - 0.5) * 0.16;
            const i = (v * size + u) * 4;
            pixels[i] = cr * (1 + n);
            pixels[i + 1] = cg * (1 + n);
            pixels[i + 2] = cb * (1 + n);
            pixels[i + 3] = 255;
          }
        }
      }
    }
  }
  return { size, pixels };
}

/** FNV-1a over the texels: changes only with an intended change of the looks or the painter. */
export function creatureAtlasChecksum(atlas: CreatureAtlas): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < atlas.pixels.length; i++) h = Math.imul(h ^ atlas.pixels[i], 0x01000193);
  return h >>> 0;
}

export type ViewSide = 'front' | 'back' | 'left' | 'right';
export const VIEW_SIDES: readonly ViewSide[] = ['front', 'left', 'back', 'right'];
/** Pixels per texel in `creatureView` (two: boxes start on half texels). */
const VIEW_SCALE = 2;
/** Texels shown across and up in `creatureView`. */
const VIEW_TEXELS_W = 26;
const VIEW_TEXELS_H = 32;
export const CREATURE_VIEW_W = VIEW_TEXELS_W * VIEW_SCALE;
export const CREATURE_VIEW_H = VIEW_TEXELS_H * VIEW_SCALE;

/** Screen x (texels) of a model point seen from a side, and its nearness to the viewer. */
function project(side: ViewSide, x: number, z: number): { sx: number; depth: number } {
  switch (side) {
    case 'front':
      return { sx: x, depth: z };
    case 'back':
      return { sx: -x, depth: -z };
    case 'left':
      return { sx: -z, depth: x };
    case 'right':
      return { sx: z, depth: -x };
  }
}

/**
 * A species seen straight from one side without perspective, standing still (RGBA,
 * `CREATURE_VIEW_W` × `CREATURE_VIEW_H`, transparent around it): the creature sheet.
 */
export function creatureView(
  atlas: CreatureAtlas,
  species: number,
  side: ViewSide,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(CREATURE_VIEW_W * CREATURE_VIEW_H * 4);
  const model: CreatureModel | null = modelOf(species);
  if (!model) return out;
  const depth = new Float32Array(CREATURE_VIEW_W * CREATURE_VIEW_H).fill(-Infinity);
  for (const b of model.boxes) {
    const r = boxFaceRect(b, side);
    const [tl] = boxFaceCorners(b, side);
    const p = project(side, tl[0], tl[2]);
    const x0 = Math.round((p.sx + VIEW_TEXELS_W / 2) * VIEW_SCALE);
    const y0 = Math.round((VIEW_TEXELS_H - tl[1]) * VIEW_SCALE);
    for (let py = 0; py < r.h * VIEW_SCALE; py++) {
      for (let px = 0; px < r.w * VIEW_SCALE; px++) {
        const x = x0 + px;
        const y = y0 + py;
        if (x < 0 || y < 0 || x >= CREATURE_VIEW_W || y >= CREATURE_VIEW_H) continue;
        const k = y * CREATURE_VIEW_W + x;
        if (depth[k] >= p.depth) continue;
        depth[k] = p.depth;
        const from =
          ((r.v + Math.floor(py / VIEW_SCALE)) * atlas.size + r.u + Math.floor(px / VIEW_SCALE)) *
          4;
        out.set(atlas.pixels.subarray(from, from + 4), k * 4);
      }
    }
  }
  return out;
}
