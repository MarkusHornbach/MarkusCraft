// The creatures' texture (Phase 9A1): a pure painter that writes every species (and both
// Snarlstump tiers, 9D1) into one RGBA atlas, seeded and shaded with noise, plus a still
// orthographic view for the sheet. No canvas.
import { TEXTURE_SEED } from '../../game/config';
import {
  BOX_FACES,
  type BoxFace,
  CREATURE_ATLAS_H,
  CREATURE_ATLAS_W,
  CREATURE_MODELS,
  type CreatureModel,
  type ModelBox,
  Role,
  boxFaceCorners,
  boxFaceRect,
  modelOf,
  tierAtlasRows,
} from '../../creatures/creatureModel';
import { SpeciesId } from '../../creatures/species';
import { deriveSeed, hash2 } from '../../util/rng';

type Rgb = readonly [number, number, number];

export interface CreatureAtlas {
  /** Texels across (the row stride) and down. */
  width: number;
  height: number;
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

// Snarlstump tier 1: light bark with darker plate seams, amber eye slits.
const STUMP_BARK: Rgb = [156, 122, 86];
const STUMP_SEAM: Rgb = [104, 78, 54];
const STUMP_CUT: Rgb = [196, 164, 112];
const STUMP_RING: Rgb = [160, 126, 84];
const STUMP_ROOT: Rgb = [118, 90, 62];
const AMBER: Rgb = [255, 180, 40];
// Tier 2: dark bark, moss patches, red eye slits.
const DARK_BARK: Rgb = [74, 56, 42];
const DARK_SEAM: Rgb = [44, 32, 26];
const DARK_CUT: Rgb = [110, 86, 60];
const DARK_ROOT: Rgb = [58, 44, 34];
const STUMP_MOSS: Rgb = [70, 108, 44];
const EMBER_RED: Rgb = [232, 44, 30];
const STUMP_SLIT: Rgb = [28, 20, 16];

/** The Snarlstump's texel at a tier: plates, seams, moss (tier 2), the eye slits. */
function stumpColor(
  tier: number,
  b: ModelBox,
  face: BoxFace,
  s: number,
  t: number,
  w: number,
  h: number,
): Rgb {
  const strong = tier === 2;
  const bark = strong ? DARK_BARK : STUMP_BARK;
  const seam = strong ? DARK_SEAM : STUMP_SEAM;
  // Moss on tier 2: patches on the upper sides and the top, by a fixed pattern.
  const mossy = strong && (s * 5 + t * 3) % 7 < 2;
  switch (b.role) {
    case Role.BODY: {
      if (face === 'top') {
        // The cut top: rings around the centre.
        const d = Math.max(Math.abs(s - (w - 1) / 2), Math.abs(t - (h - 1) / 2));
        if (mossy && d > 2) return STUMP_MOSS;
        return Math.floor(d) % 2 === 0 ? (strong ? DARK_CUT : STUMP_CUT) : STUMP_RING;
      }
      if (face === 'bottom') return seam;
      if (face === 'front') {
        // Two eye slits, two texels wide, with a dark rim below; a dark crack of a mouth.
        if (t === 3 && (s === 2 || s === 3 || s === w - 4 || s === w - 3)) {
          return strong ? EMBER_RED : AMBER;
        }
        if (t === 4 && (s === 2 || s === 3 || s === w - 4 || s === w - 3)) return STUMP_SLIT;
        if (t === 7 && s >= 3 && s <= w - 4) return STUMP_SLIT;
      }
      if (strong && t < 4 && mossy) return STUMP_MOSS;
      // Bark plates: vertical seams every third column, plate edges offset per column.
      if (s % 3 === 2) return seam;
      if ((t + (Math.floor(s / 3) % 2) * 2) % 4 === 0) return seam;
      return bark;
    }
    case Role.LEG_FL:
    case Role.LEG_FR:
    case Role.ARM_L:
    case Role.ARM_R:
      if (face === 'bottom' || t >= h - 1) return seam;
      return s % 2 === 0 ? (strong ? DARK_ROOT : STUMP_ROOT) : bark;
    case Role.CROWN:
      if (face === 'top') return strong ? STUMP_MOSS : STUMP_CUT;
      return t === 0 && strong ? STUMP_MOSS : strong ? DARK_ROOT : STUMP_ROOT;
    default:
      return bark;
  }
}

// Cragkeeper tier 1 (Phase 9 part E1): grey-green stone slabs, moss, an amber seam.
const CRAG_SLAB: Rgb = [122, 130, 114];
const CRAG_MORTAR: Rgb = [80, 86, 76];
const CRAG_MOSS: Rgb = [86, 122, 58];
const CRAG_KNUCKLE: Rgb = [156, 158, 146];
const CRAG_ROOT: Rgb = [104, 80, 54];
// Tier 2: dark slabs, red seam.
const CRAG_DARK_SLAB: Rgb = [66, 64, 70];
const CRAG_DARK_MORTAR: Rgb = [36, 34, 40];
const CRAG_DARK_KNUCKLE: Rgb = [100, 96, 104];
const CRAG_DARK_ROOT: Rgb = [62, 46, 34];
/** The seam's glow: amber and red, picked out by the shader in the telegraph and daze. */
export const CRAG_SEAM_1: Rgb = [255, 172, 40];
export const CRAG_SEAM_2: Rgb = [240, 48, 28];

/** The Cragkeeper's texel at a tier: slab courses, moss, root strands, the seam. */
function cragColor(
  tier: number,
  b: ModelBox,
  face: BoxFace,
  s: number,
  t: number,
  w: number,
  h: number,
): Rgb {
  const strong = tier === 2;
  const slab = strong ? CRAG_DARK_SLAB : CRAG_SLAB;
  const mortar = strong ? CRAG_DARK_MORTAR : CRAG_MORTAR;
  const root = strong ? CRAG_DARK_ROOT : CRAG_ROOT;
  // Moss in patches by a fixed pattern: more on tier 1, a little on tier 2.
  const mossy = (s * 7 + t * 5) % 11 < (strong ? 1 : 3);
  /** Stacked slabs: a course every `course` rows, joints offset from course to course. */
  const courses = (course: number, joint: number): Rgb => {
    if (t % course === course - 1) return mortar;
    if ((s + Math.floor(t / course) * Math.floor(joint / 2)) % joint === joint - 1) return mortar;
    return slab;
  };
  switch (b.role) {
    case Role.BODY: {
      if (face === 'top') return mossy || !strong ? CRAG_MOSS : slab;
      if (face === 'bottom') return mortar;
      // Root strands down the front and back from the shoulders.
      if ((face === 'front' || face === 'back') && t < 13 && (s === 2 || s === w - 3)) {
        return (t + s) % 3 === 0 ? mortar : root;
      }
      if (t < 4 && mossy) return CRAG_MOSS;
      return courses(4, 6);
    }
    case Role.HEAD:
      if (face === 'top') return strong ? slab : CRAG_MOSS;
      if (face === 'bottom') return mortar;
      // The seam: a glowing slit across the face, with a dark rim under it.
      if (face === 'front') {
        if (t === 3 && s >= 1 && s <= w - 2) return strong ? CRAG_SEAM_2 : CRAG_SEAM_1;
        if (t === 4 && s >= 1 && s <= w - 2) return mortar;
      }
      if (t === 0 && mossy) return CRAG_MOSS;
      return slab;
    case Role.ARM_L:
    case Role.ARM_R:
      if (face === 'top') return mortar;
      // Knuckle stones at the hand: the last rows, lighter and blocky.
      if (t >= h - 4 || face === 'bottom') {
        return (s + t) % 3 === 0 ? slab : strong ? CRAG_DARK_KNUCKLE : CRAG_KNUCKLE;
      }
      if (t < 3 && mossy) return CRAG_MOSS;
      return courses(5, 4);
    case Role.LEG_FL:
    case Role.LEG_FR:
      if (face === 'bottom' || t >= h - 1) return mortar;
      return courses(3, 5);
    default:
      return slab;
  }
}

// Murkling (Trial 1d): soot with a cold tint, pale eyes that show where nothing else does.
const SOOT: Rgb = [34, 32, 42];
const SOOT_DARK: Rgb = [20, 18, 26];
const SOOT_DUST: Rgb = [52, 50, 62];
const PALE_EYE: Rgb = [222, 236, 214];
const MURK_MOUTH: Rgb = [12, 12, 18];

/** The Murkling's texel: streaked soot, two tall pale eyes over a black mouth. */
function murkColor(b: ModelBox, face: BoxFace, s: number, t: number, w: number, h: number): Rgb {
  if (b.role === Role.HEAD && face === 'front') {
    const inEye = s <= 1 || s >= w - 2;
    if (inEye && t >= 1 && t <= 3) return PALE_EYE;
    if (t === 4 && s >= 1 && s <= w - 2) return MURK_MOUTH;
    return SOOT_DARK;
  }
  if (b.role === Role.CROWN) return t === 0 ? SOOT_DUST : SOOT_DARK;
  if (face === 'bottom' || t >= h - 1) return SOOT_DARK;
  return (s * 5 + t * 3) % 7 === 0 ? SOOT_DUST : SOOT;
}

/** Colour of one texel of a box's face; `s`, `t` from the face's top left as seen from outside. */
function texelColor(
  species: number,
  b: ModelBox,
  face: BoxFace,
  s: number,
  t: number,
  w: number,
  h: number,
  tier: number,
): Rgb {
  if (species === SpeciesId.SNARLSTUMP) return stumpColor(tier, b, face, s, t, w, h);
  if (species === SpeciesId.CRAGKEEPER) return cragColor(tier, b, face, s, t, w, h);
  if (species === SpeciesId.MURKLING) return murkColor(b, face, s, t, w, h);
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

/**
 * Paints every species into one atlas, the hostile ones twice (tier 1, then tier 2
 * `tierAtlasRows` lower); the same every time (seeded, no randomness of its own).
 */
export function paintCreatureAtlas(): CreatureAtlas {
  const width = CREATURE_ATLAS_W;
  const height = CREATURE_ATLAS_H;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const seed = deriveSeed(TEXTURE_SEED, SALT_CREATURE_TEXTURE);
  for (const model of CREATURE_MODELS) {
    const rows = tierAtlasRows(model.species);
    const tiers = rows > 0 ? 2 : 1;
    for (let tier = 1; tier <= tiers; tier++) {
      const dv = (tier - 1) * rows;
      for (const b of model.boxes) {
        for (const face of BOX_FACES) {
          const r = boxFaceRect(b, face);
          for (let t = 0; t < r.h; t++) {
            for (let s = 0; s < r.w; s++) {
              const u = r.u + s;
              const v = r.v + t + dv;
              const [cr, cg, cb] = texelColor(model.species, b, face, s, t, r.w, r.h, tier);
              // Noise shading per texel, so no colour is flat.
              const n = ((hash2(seed, u, v) & 0xff) / 255 - 0.5) * 0.16;
              const i = (v * width + u) * 4;
              pixels[i] = cr * (1 + n);
              pixels[i + 1] = cg * (1 + n);
              pixels[i + 2] = cb * (1 + n);
              pixels[i + 3] = 255;
            }
          }
        }
      }
    }
  }
  return { width, height, pixels };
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
  tier = 1,
): Uint8ClampedArray {
  const dv = tier === 2 ? tierAtlasRows(species) : 0;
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
          ((r.v + dv + Math.floor(py / VIEW_SCALE)) * atlas.width +
            r.u +
            Math.floor(px / VIEW_SCALE)) *
          4;
        out.set(atlas.pixels.subarray(from, from + 4), k * 4);
      }
    }
  }
  return out;
}
