// The look of each species as data: boxes in texels with a role, a pivot and a place in the
// creature atlas. Shapes and proportions of this game's own (Phase 9A1 report, hard rule 1).
import { SpeciesId } from './species';

/** Texels per block. */
export const CREATURE_TEXELS_PER_BLOCK = 16;
/**
 * The creature atlas in texels: the animals in rows 0–63 (Phase 9A1), the Snarlstump's
 * tier 1 in rows 64–95 and its tier 2 in rows 96–127 (Phase 9D1), the Cragkeeper's tier 1
 * in rows 128–191 and its tier 2 in rows 192–255 (Phase 9E1), the Murkling in rows 256–287
 * (Trial 1d); each appended below, so the
 * texels above never move.
 */
export const CREATURE_ATLAS_W = 64;
export const CREATURE_ATLAS_H = 288;
/** Rows between the Snarlstump's tier 1 and tier 2 faces. */
export const TIER_ATLAS_ROWS = 32;
/** Rows between the Cragkeeper's tier 1 and tier 2 faces. */
export const CRAG_TIER_ATLAS_ROWS = 64;

/** Rows between a species' tier 1 and tier 2 faces; 0 for a species with one look. */
export function tierAtlasRows(species: number): number {
  if (species === SpeciesId.SNARLSTUMP) return TIER_ATLAS_ROWS;
  if (species === SpeciesId.CRAGKEEPER) return CRAG_TIER_ATLAS_ROWS;
  return 0;
}

/** What a box does when the creature moves; the vertex shader reads the number. */
export const Role = {
  BODY: 0,
  HEAD: 1,
  LEG_FL: 2,
  LEG_FR: 3,
  LEG_BL: 4,
  LEG_BR: 5,
  EAR: 6,
  ANTLER: 7,
  TAIL: 8,
  NECK: 9,
  /** Phase 9 part D: the Snarlstump's root-arms and its crown of twigs. */
  ARM_L: 10,
  ARM_R: 11,
  CROWN: 12,
} as const;
export type RoleId = (typeof Role)[keyof typeof Role];

/** Faces of a box, named by the side they look to. The creature looks along +z. */
export type BoxFace = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';
export const BOX_FACES: readonly BoxFace[] = ['front', 'back', 'left', 'right', 'top', 'bottom'];

export type Vec3 = readonly [number, number, number];

export interface ModelBox {
  role: RoleId;
  /** Corners in texels; the feet's centre is the origin, the creature looks along +z. */
  lo: Vec3;
  hi: Vec3;
  /** The point the box turns about (texels). */
  pivot: Vec3;
  /** Top left of the box's faces in the atlas (texels). Boxes of one shape share them. */
  u: number;
  v: number;
}

export interface CreatureModel {
  species: number;
  boxes: readonly ModelBox[];
  /** The head, its ears and antlers turn about this point (texels). */
  headPivot: Vec3;
}

/** Width, height and depth of a box in texels. */
export function boxSize(b: ModelBox): Vec3 {
  return [b.hi[0] - b.lo[0], b.hi[1] - b.lo[1], b.hi[2] - b.lo[2]];
}

/**
 * Where a face lies in the atlas: front and back (w × h), left and right (d × h), top and
 * bottom (w × d), side by side from the box's (u, v). Each face is seen from outside, its
 * top row up (top: the back edge up; bottom: the front edge up).
 */
export function boxFaceRect(
  b: ModelBox,
  face: BoxFace,
): { u: number; v: number; w: number; h: number } {
  const [w, h, d] = boxSize(b);
  const { u, v } = b;
  switch (face) {
    case 'front':
      return { u, v, w, h };
    case 'back':
      return { u: u + w, v, w, h };
    case 'left':
      return { u: u + 2 * w, v, w: d, h };
    case 'right':
      return { u: u + 2 * w + d, v, w: d, h };
    case 'top':
      return { u: u + 2 * w + 2 * d, v, w, h: d };
    case 'bottom':
      return { u: u + 3 * w + 2 * d, v, w, h: d };
  }
}

/**
 * The corners of a face as seen from outside: top left, top right, bottom right, bottom
 * left (texels). "Left" is the +x side: the creature's own left when it looks along +z.
 */
export function boxFaceCorners(b: ModelBox, face: BoxFace): [Vec3, Vec3, Vec3, Vec3] {
  const [x0, y0, z0] = b.lo;
  const [x1, y1, z1] = b.hi;
  switch (face) {
    case 'front':
      return [
        [x0, y1, z1],
        [x1, y1, z1],
        [x1, y0, z1],
        [x0, y0, z1],
      ];
    case 'back':
      return [
        [x1, y1, z0],
        [x0, y1, z0],
        [x0, y0, z0],
        [x1, y0, z0],
      ];
    case 'left':
      return [
        [x1, y1, z1],
        [x1, y1, z0],
        [x1, y0, z0],
        [x1, y0, z1],
      ];
    case 'right':
      return [
        [x0, y1, z0],
        [x0, y1, z1],
        [x0, y0, z1],
        [x0, y0, z0],
      ];
    case 'top':
      return [
        [x0, y1, z0],
        [x1, y1, z0],
        [x1, y1, z1],
        [x0, y1, z1],
      ];
    case 'bottom':
      return [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y0, z0],
        [x0, y0, z0],
      ];
  }
}

const box = (role: RoleId, lo: Vec3, hi: Vec3, pivot: Vec3, u: number, v: number): ModelBox => ({
  role,
  lo,
  hi,
  pivot,
  u,
  v,
});

/**
 * Tufthop: a round cream body low on short legs, a small head in front, two long upright
 * ears with dark tufts, a puff of a tail. About 10 texels tall without the ears.
 */
const TUFTHOP: CreatureModel = {
  species: SpeciesId.TUFTHOP,
  headPivot: [0, 7, 3],
  boxes: [
    box(Role.BODY, [-4, 2, -4.5], [4, 8, 3.5], [0, 2, 0], 0, 0),
    box(Role.HEAD, [-3, 6, 2], [3, 11, 7], [0, 7, 3], 0, 8),
    box(Role.EAR, [-2.5, 11, 3.5], [-0.5, 18, 4.5], [-1.5, 11, 4], 48, 0),
    box(Role.EAR, [0.5, 11, 3.5], [2.5, 18, 4.5], [1.5, 11, 4], 48, 0),
    box(Role.LEG_BL, [2, 0, -4], [4, 2, 0], [3, 2, -2], 34, 8),
    box(Role.LEG_BR, [-4, 0, -4], [-2, 2, 0], [-3, 2, -2], 34, 8),
    box(Role.LEG_FL, [1, 0, 1], [3, 2, 3], [2, 2, 2], 50, 8),
    box(Role.LEG_FR, [-3, 0, 1], [-1, 2, 3], [-2, 2, 2], 50, 8),
    box(Role.TAIL, [-1.5, 4, -6.5], [1.5, 7, -4.5], [0, 5.5, -4.5], 0, 13),
  ],
};

/**
 * Bramblebuck: a slender body high on four long legs, an upright neck, a long narrow head
 * and branching twig antlers (two beams, two side twigs) whose ends carry leaves. The back
 * is moss green. 24 texels to the top of the head.
 */
const BRAMBLEBUCK: CreatureModel = {
  species: SpeciesId.BRAMBLEBUCK,
  headPivot: [0, 21, 7],
  boxes: [
    box(Role.BODY, [-3, 11, -7.5], [3, 17, 6.5], [0, 11, 0], 0, 16),
    box(Role.LEG_FL, [1, 0, 3.5], [3, 12, 5.5], [2, 12, 4.5], 52, 16),
    box(Role.LEG_FR, [-3, 0, 3.5], [-1, 12, 5.5], [-2, 12, 4.5], 52, 16),
    box(Role.LEG_BL, [1, 0, -6.5], [3, 12, -4.5], [2, 12, -5.5], 52, 16),
    box(Role.LEG_BR, [-3, 0, -6.5], [-1, 12, -4.5], [-2, 12, -5.5], 52, 16),
    box(Role.NECK, [-1.5, 15, 4.5], [1.5, 22, 7.5], [0, 15, 6], 0, 30),
    box(Role.HEAD, [-2, 20, 6], [2, 24, 12], [0, 21, 7], 18, 30),
    box(Role.ANTLER, [-2, 24, 7], [-1, 29, 8], [-1.5, 24, 7.5], 46, 30),
    box(Role.ANTLER, [1, 24, 7], [2, 29, 8], [1.5, 24, 7.5], 46, 30),
    box(Role.ANTLER, [-5, 27, 7], [-2, 28, 8], [-2, 27.5, 7.5], 0, 37),
    box(Role.ANTLER, [2, 27, 7], [5, 28, 8], [2, 27.5, 7.5], 0, 37),
    box(Role.TAIL, [-1, 13, -8.5], [1, 16, -7.5], [0, 16, -7.5], 14, 37),
  ],
};

/**
 * Snarlstump (Phase 9 part D): a walking tree stump, a trunk with bark plates on two short
 * legs, two root-arms hanging from its shoulders, a crown of stubby twigs and two glowing
 * eye slits on the trunk's front. 17 texels to the trunk's top (the box, 1.1 blocks), 21
 * with the crown. Faces in rows 64–95 (tier 1); tier 2 repeats them 32 rows lower.
 */
const SNARLSTUMP: CreatureModel = {
  species: SpeciesId.SNARLSTUMP,
  headPivot: [0, 14, 4],
  boxes: [
    box(Role.BODY, [-5, 5, -4], [5, 17, 4], [0, 5, 0], 0, 64),
    box(Role.LEG_FL, [1, 0, -1.5], [4, 5, 1.5], [2.5, 5, 0], 0, 76),
    box(Role.LEG_FR, [-4, 0, -1.5], [-1, 5, 1.5], [-2.5, 5, 0], 0, 76),
    box(Role.ARM_L, [5, 7, -1], [7, 15, 1], [6, 15, 0], 18, 76),
    box(Role.ARM_R, [-7, 7, -1], [-5, 15, 1], [-6, 15, 0], 18, 76),
    box(Role.CROWN, [-4, 17, -3], [-2, 20, -1], [-3, 17, -2], 30, 76),
    box(Role.CROWN, [1, 17, -2], [3, 20, 0], [2, 17, -1], 30, 76),
    box(Role.CROWN, [-1, 17, 1], [1, 20, 3], [0, 17, 2], 30, 76),
  ],
};

/**
 * Cragkeeper (Phase 9 part E1): a broad trunk of stacked stone slabs on short thick legs,
 * a head block sunk between the shoulders with a glowing seam across its face, two long
 * arms ending in knuckle stones that hang to the knees, root strands over the slabs. 35
 * texels to the head's top (the box is 2.4 blocks), 20 across with the arms (1.3).
 * Faces in rows 128–168 (tier 1); tier 2 repeats them 64 rows lower.
 */
const CRAGKEEPER: CreatureModel = {
  species: SpeciesId.CRAGKEEPER,
  headPivot: [0, 28, 1],
  boxes: [
    box(Role.BODY, [-6, 9, -4], [6, 30, 4], [0, 9, 0], 0, 128),
    box(Role.ARM_L, [6, 8, -2], [10, 28, 2], [8, 28, 0], 0, 149),
    box(Role.ARM_R, [-10, 8, -2], [-6, 28, 2], [-8, 28, 0], 0, 149),
    box(Role.LEG_FL, [1, 0, -2.5], [6, 9, 2.5], [3.5, 9, 0], 24, 149),
    box(Role.LEG_FR, [-6, 0, -2.5], [-1, 9, 2.5], [-3.5, 9, 0], 24, 149),
    box(Role.HEAD, [-3, 27, -1], [3, 35, 5], [0, 28, 1], 24, 158),
  ],
};

/**
 * Murkling (Trial 1d): a low hunched lump of soot on four stubs, three ragged tufts along its
 * back and a wide flat face that is mostly two pale eyes. 11 texels tall (the box, 0.7 blocks).
 */
const MURKLING: CreatureModel = {
  species: SpeciesId.MURKLING,
  headPivot: [0, 5, 2],
  boxes: [
    box(Role.BODY, [-4, 2, -5], [4, 9, 3], [0, 2, 0], 0, 256),
    box(Role.HEAD, [-3, 3, 1], [3, 9, 5], [0, 5, 2], 0, 264),
    box(Role.CROWN, [-3, 9, -3], [-1, 11, -1], [-2, 9, -2], 32, 264),
    box(Role.CROWN, [1, 9, -4], [3, 11, -2], [2, 9, -3], 32, 264),
    box(Role.CROWN, [-1, 9, 0], [1, 11, 2], [0, 9, 1], 32, 264),
    box(Role.LEG_FL, [2, 0, 1], [4, 2, 3], [3, 2, 2], 48, 256),
    box(Role.LEG_FR, [-4, 0, 1], [-2, 2, 3], [-3, 2, 2], 48, 256),
    box(Role.LEG_BL, [2, 0, -5], [4, 2, -3], [3, 2, -4], 48, 256),
    box(Role.LEG_BR, [-4, 0, -5], [-2, 2, -3], [-3, 2, -4], 48, 256),
  ],
};

export const CREATURE_MODELS: readonly CreatureModel[] = [
  TUFTHOP,
  BRAMBLEBUCK,
  SNARLSTUMP,
  CRAGKEEPER,
  MURKLING,
];

/** The model of a species, or null for an unknown id. */
export function modelOf(species: number): CreatureModel | null {
  for (const m of CREATURE_MODELS) if (m.species === species) return m;
  return null;
}
