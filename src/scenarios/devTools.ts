// The lab's dev tools (Lab 1b), pure part: what each tool gives, where camps and jumps land.
import {
  DEV_CAMP_AHEAD,
  DEV_CAMP_APPROACH,
  DEV_CAMP_SEARCH,
  DEV_SETTLE_RANGE,
  PLAYER_EYE_HEIGHT,
  WORLD_HEIGHT,
} from '../game/config';
import { type Camp, campPlanner } from '../creatures/camps';
import { SPECIES, speciesById } from '../creatures/species';
import { isHostileCampId } from '../enemies/hostileCamps';
import { stackSizeOf } from '../items/items';
import { BLOCK_SOLID, Block } from '../world/blocks';
import type { SiteCell } from '../world/generation/terrainV3';
import type { WorldGen } from '../world/generation/worldOptions';
import { GUARD_ANCHOR_ABOVE, lookAt } from './resolve';
import { type GuardSite, stairCellAt } from '../guards/chamber';
import { nearestGuardCamp } from '../guards/guardCamps';
import type { Anchor } from './types';
import { MAP_LAYERS } from '../radar/layers/catalogue';
import type { MapDev } from '../radar/layers/states';

/** Reads blocks of a world (the open world, or generated terrain where it has no chunk). */
export interface BlockReader {
  get(x: number, y: number, z: number): number;
}

/** A pose a jump puts the player in: feet at the cell's centre. */
export interface JumpPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

/** "Time": the four buttons and the time of day each sets. */
export const DEV_TIMES: readonly { label: string; time: number }[] = [
  { label: 'Sunrise', time: 0 },
  { label: 'Noon', time: 0.25 },
  { label: 'Sunset', time: 0.5 },
  { label: 'Midnight', time: 0.75 },
];

/** What a jump button aims at. */
export type JumpTarget =
  | { kind: 'start' }
  | { kind: 'anchor'; anchor: Exclude<Anchor, 'spawn'> }
  | { kind: 'camp'; species: number }
  /** The stair step above the nearest guarded chamber (Phase 9 part E1). */
  | { kind: 'guarded' };

/** "Jump": the buttons in panel order. */
export const DEV_JUMPS: readonly { label: string; target: JumpTarget }[] = [
  { label: 'Back to start', target: { kind: 'start' } },
  { label: 'Loot chest', target: { kind: 'anchor', anchor: 'lootChest' } },
  { label: 'Cave mouth', target: { kind: 'anchor', anchor: 'caveMouth' } },
  { label: 'Ravine', target: { kind: 'anchor', anchor: 'ravine' } },
  { label: 'Mine shaft', target: { kind: 'anchor', anchor: 'shaftChamber' } },
  // A chamber species (the Cragkeeper) has its own jump and camp (Phase 9 part E1).
  ...SPECIES.filter((s) => s.habitat !== 'chamber' && s.habitat !== 'dark').map((s) => ({
    label: `${s.name} camp`,
    target: { kind: 'camp', species: s.id } as JumpTarget,
  })),
  { label: 'Guarded chamber', target: { kind: 'guarded' } },
];

/** A camp button: its species and tier; `guard`: a guard test camp around the player. */
export interface DevCamp {
  label: string;
  species: number;
  tier: 1 | 2;
  guard?: true;
  /** Balance 1a's "Single …" buttons: the camp's count (else the species' usual one). */
  count?: number;
}

/**
 * "Camp": one button per animal species, and per tier of a hostile one (Phase 9 part D:
 * "Snarlstump camp", "Strong snarlstump camp"); last the Cragkeeper's (Phase 9 part E1: a
 * tier-1 guard test camp whose chamber is the 7 × 7 × 3 box around the player's spot).
 * Balance 1a adds a single foe per hostile tier and the strong Cragkeeper (the arena).
 */
export const DEV_CAMPS: readonly DevCamp[] = [
  ...SPECIES.filter((s) => s.habitat !== 'chamber' && s.habitat !== 'dark').flatMap(
    (s): DevCamp[] =>
      s.hostile
        ? [
            { label: `${s.name} camp`, species: s.id, tier: 1 },
            { label: `Strong ${s.name.toLowerCase()} camp`, species: s.id, tier: 2 },
            { label: `Single ${s.name}`, species: s.id, tier: 1, count: 1 },
            { label: `Single strong ${s.name}`, species: s.id, tier: 2, count: 1 },
          ]
        : [{ label: `${s.name} camp`, species: s.id, tier: 1 }],
  ),
  ...SPECIES.filter((s) => s.habitat === 'chamber').flatMap((s): DevCamp[] => [
    { label: `${s.name} camp`, species: s.id, tier: 1, guard: true },
    { label: `Strong ${s.name} camp`, species: s.id, tier: 2, guard: true },
  ]),
];

/** "Clear creatures" (Balance 1a): every test camp and its creatures go. */
export const DEV_CLEAR_CREATURES = 'Clear creatures';

/**
 * The guard test site of "Cragkeeper camp": the chamber's centre and floor are the player's
 * feet cell (Phase 9 part E1).
 */
export function guardTestSite(p: { x: number; y: number; z: number }): GuardSite {
  return { shaftX: Math.floor(p.x), shaftZ: Math.floor(p.z), floorY: Math.floor(p.y) };
}

/**
 * Balance 1a: the guard test site where the player stands. Next to a log column two blocks
 * high (the arena's chamber-like room) the column is the chamber's centre, as in a real
 * guarded shaft; elsewhere the player's feet cell is (`guardTestSite`).
 */
export function guardSiteAt(r: BlockReader, p: { x: number; y: number; z: number }): GuardSite {
  const site = guardTestSite(p);
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = site.shaftX + dx;
      const z = site.shaftZ + dz;
      if (r.get(x, site.floorY, z) === Block.LOG && r.get(x, site.floorY + 1, z) === Block.LOG) {
        return { shaftX: x, shaftZ: z, floorY: site.floorY };
      }
    }
  }
  return site;
}

/**
 * "Guarded chamber": the stair step `GUARD_ANCHOR_ABOVE` above the floor of the natural guard
 * camp nearest the player within `radius`, facing the way it was; null if there is none.
 */
export function guardedJump(
  r: BlockReader,
  seed: number,
  gen: WorldGen,
  from: { x: number; z: number; yaw: number },
  radius: number,
): JumpPose | null {
  const guards = campPlanner(seed, gen).guards;
  const camp = nearestGuardCamp(guards, Math.floor(from.x), Math.floor(from.z), radius);
  const shaft = camp ? guards.shaftOf(camp) : null;
  const step = shaft ? stairCellAt(shaft, shaft.floor + GUARD_ANCHOR_ABOVE) : null;
  return step ? placeJump(r, step, from.yaw) : null;
}

/** The line of a jump this world does not have. */
export const NONE_NEARBY = 'None nearby';
/** The panel's line when "Camp" finds no land. */
export const NO_LAND_AHEAD = 'No land ahead';

/** "Give": one full stack (tools have a stack size of 1). */
export function giveCount(item: number): number {
  return stackSizeOf(item);
}

/** "Camp": a species' usual group size, the middle of its range (rounded up). */
export function usualCampCount(species: number): number {
  const s = speciesById(species);
  return s ? Math.ceil((s.group.min + s.group.max) / 2) : 1;
}

function isFree(r: BlockReader, x: number, y: number, z: number): boolean {
  const id = r.get(x, y, z);
  return BLOCK_SOLID[id] !== 1 && id !== Block.WATER;
}

/** Feet and head free (no solid block, no water) and a solid block below. */
export function isStandable(r: BlockReader, x: number, y: number, z: number): boolean {
  if (y < 1 || y + 1 >= WORLD_HEIGHT) return false;
  return isFree(r, x, y, z) && isFree(r, x, y + 1, z) && BLOCK_SOLID[r.get(x, y - 1, z)] === 1;
}

/**
 * The standing cell nearest to a place in its column: the cell itself, then down, then up,
 * at most `DEV_SETTLE_RANGE` (a cave mouth's anchor lies above the carved floor).
 */
export function settle(r: BlockReader, cell: SiteCell): SiteCell | null {
  if (isStandable(r, cell.x, cell.y, cell.z)) return cell;
  for (let d = 1; d <= DEV_SETTLE_RANGE; d++) {
    if (isStandable(r, cell.x, cell.y - d, cell.z)) return { ...cell, y: cell.y - d };
  }
  for (let d = 1; d <= DEV_SETTLE_RANGE; d++) {
    if (isStandable(r, cell.x, cell.y + d, cell.z)) return { ...cell, y: cell.y + d };
  }
  return null;
}

/** Y of the highest block that is neither air nor leaves (as `World.surfaceY`), or -1. */
export function surfaceY(r: BlockReader, x: number, z: number): number {
  for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
    const id = r.get(x, y, z);
    if (id !== Block.AIR && id !== Block.LEAVES) return y;
  }
  return -1;
}

/** The standing cell on the surface of a land column (its top is no water), or null. */
export function landCell(r: BlockReader, x: number, z: number): SiteCell | null {
  const top = surfaceY(r, x, z);
  if (top < 0 || r.get(x, top, z) === Block.WATER) return null;
  return isStandable(r, x, top + 1, z) ? { x, y: top + 1, z } : null;
}

/**
 * "Camp": the land column nearest to the spot `DEV_CAMP_AHEAD` ahead of the view
 * (horizontally), within `DEV_CAMP_SEARCH`; null for "No land ahead". Ties go to the
 * first in a fixed scan order, so the answer is deterministic.
 */
export function campSite(
  r: BlockReader,
  from: { x: number; z: number },
  yaw: number,
): SiteCell | null {
  // `viewDirection` is (−sin yaw, ·, −cos yaw).
  const cx = Math.floor(from.x - Math.sin(yaw) * DEV_CAMP_AHEAD);
  const cz = Math.floor(from.z - Math.cos(yaw) * DEV_CAMP_AHEAD);
  let best: SiteCell | null = null;
  let bestD = Infinity;
  for (let dz = -DEV_CAMP_SEARCH; dz <= DEV_CAMP_SEARCH; dz++) {
    for (let dx = -DEV_CAMP_SEARCH; dx <= DEV_CAMP_SEARCH; dx++) {
      const d = dx * dx + dz * dz;
      if (d > DEV_CAMP_SEARCH * DEV_CAMP_SEARCH || d >= bestD) continue;
      const cell = landCell(r, cx + dx, cz + dz);
      if (!cell) continue;
      best = cell;
      bestD = d;
    }
  }
  return best;
}

/** A pose standing in a cell, facing a point (its y is the eye's height when left out). */
function poseIn(cell: SiteCell, face: { x: number; z: number } | null, yaw: number): JumpPose {
  const eye = { x: cell.x + 0.5, y: cell.y + PLAYER_EYE_HEIGHT, z: cell.z + 0.5 };
  const view = face
    ? {
        yaw: lookAt(eye, { x: Math.floor(face.x), y: cell.y + 1, z: Math.floor(face.z) }).yaw,
        pitch: 0,
      }
    : { yaw, pitch: 0 };
  return { x: eye.x, y: cell.y, z: eye.z, ...view };
}

/** A jump to a place: its standing cell, keeping the view's direction; null if none. */
export function placeJump(r: BlockReader, place: SiteCell, yaw: number): JumpPose | null {
  const cell = settle(r, place);
  return cell ? poseIn(cell, null, yaw) : null;
}

/**
 * A jump to a camp: the surface `DEV_CAMP_APPROACH` from its centre on the player's side,
 * else on one of the eight compass sides (in a fixed order), facing the centre.
 */
export function campJump(
  r: BlockReader,
  camp: { x: number; z: number },
  from: { x: number; z: number },
): JumpPose | null {
  const centre = { x: camp.x + 0.5, z: camp.z + 0.5 };
  const dx = from.x - centre.x;
  const dz = from.z - centre.z;
  const len = Math.hypot(dx, dz);
  const sides: { x: number; z: number }[] = len > 1e-6 ? [{ x: dx / len, z: dz / len }] : [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    sides.push({ x: Math.cos(a), z: Math.sin(a) });
  }
  for (const side of sides) {
    const x = Math.floor(centre.x + side.x * DEV_CAMP_APPROACH);
    const z = Math.floor(centre.z + side.z * DEV_CAMP_APPROACH);
    const cell = landCell(r, x, z);
    if (cell) return poseIn(cell, centre, 0);
  }
  return null;
}

/**
 * The nearest natural hostile camp of a species within `radius` (horizontal) of a point,
 * or null (Phase 9 part D: "Snarlstump camp"). Read from the camp planner, as the sim knows
 * only the camps near the player; test camps are never natural.
 */
export function nearestHostileCamp(
  seed: number,
  gen: WorldGen,
  species: number,
  from: { x: number; z: number },
  radius: number,
): Camp | null {
  const near: Camp[] = [];
  const x = Math.floor(from.x);
  const z = Math.floor(from.z);
  campPlanner(seed, gen).campsIn(x - radius, z - radius, x + radius, z + radius, near);
  let best: Camp | null = null;
  let bestD = radius;
  for (const c of near) {
    if (!isHostileCampId(c.id) || c.species !== species) continue;
    const d = Math.hypot(c.x + 0.5 - from.x, c.z + 0.5 - from.z);
    if (d <= bestD) {
      best = c;
      bestD = d;
    }
  }
  return best;
}

/** "Map" (Map 1a): the ring buttons (null: automatic). */
export const DEV_MAP_RINGS: readonly { label: string; ring: number | null }[] = [
  { label: 'Auto', ring: null },
  { label: '0', ring: 0 },
  { label: '1', ring: 1 },
  { label: '2', ring: 2 },
  { label: '3', ring: 3 },
];

/** "Map": the focus buttons: automatic, none, then every layer a focus can narrow to. */
export const DEV_MAP_FOCUS: readonly { label: string; focus: string | null }[] = [
  { label: 'Auto', focus: null },
  { label: 'None', focus: 'none' },
  ...MAP_LAYERS.filter((l) => l.focus !== undefined).map((l) => ({
    label: l.label.en,
    focus: l.key,
  })),
];

/** A layer's override as the panel shows it. */
export type DevLayerMode = 'auto' | 'force' | 'hide';

export function devLayerMode(dev: MapDev, key: string): DevLayerMode {
  return dev.layers[key] ?? 'auto';
}

/** The layer button's next step: Auto → Force → Hide → Auto. */
export function cycleDevLayer(dev: MapDev, key: string): MapDev {
  const now = devLayerMode(dev, key);
  const layers: Record<string, 'force' | 'hide'> = { ...dev.layers };
  if (now === 'auto') layers[key] = 'force';
  else if (now === 'force') layers[key] = 'hide';
  else delete layers[key];
  return { ...dev, layers };
}

/** The label of a layer mode ("Force"). */
export function devLayerModeLabel(mode: DevLayerMode): string {
  return mode === 'auto' ? 'Auto' : mode === 'force' ? 'Force' : 'Hide';
}
