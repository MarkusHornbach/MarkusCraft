// The radar scan: the nearest veins per ore kind around the feet, corrected by the loaded
// blocks, and the nearest places per place kind (Phase 8 part B2b).
import {
  CHUNK_SIZE,
  PLACE_REGION,
  RADAR_COARSE_DIST,
  RADAR_EXACT_DIST,
  RADAR_LEVEL_DY,
} from '../game/config';
import type { Camp, CampPlanner } from '../creatures/camps';
import { Block } from '../world/blocks';
import { isEmptyState } from '../world/blockState';
import { blockIndex, chunkKey } from '../world/chunk';
import type { World } from '../world/World';
import { ORE_CELL, VEIN_REACH } from '../world/generation/ores';
import type { MapLayer } from './layers/catalogue';
import type { PlaceIndex, RadarPlace } from './places';
import { VeinIndex } from './veins';

/** The depth hint of a vein, relative to the player's feet (plan section 3). */
export type RadarHint = 'none' | { coarse: 'up' | 'level' | 'down' } | { exact: number };

export interface RadarEntry {
  /** The kind's key ("coal"). */
  kind: string;
  /** From the feet cell to the vein's nearest counting cell. */
  dx: number;
  dy: number;
  dz: number;
  /** 3D distance. */
  dist: number;
  hint: RadarHint;
  /** A chest in a guarded shaft (Phase 9 part E1); absent otherwise. */
  guarded?: true;
  /** Map 1b, another player: the look colour (0xRRGGBB), the name's first letter, the yaw. */
  colour?: number;
  letter?: string;
  yaw?: number;
  /** Story 3 H5: the symbol of a story mark that is no pennant. */
  mark?: 'house' | 'riddle' | 'mine';
}

/** Direction and distance to the nearest vein of a kind with none in range. */
export interface RadarBeyond {
  kind: string;
  dx: number;
  dz: number;
  dist: number;
  /** A chest in a guarded shaft (Phase 9 part E1); absent otherwise. */
  guarded?: true;
  /** Map 1b: another player's look colour. */
  colour?: number;
}

export interface RadarScan {
  /** Per kind (in the order of `kinds`) the nearest veins in range, nearest first. */
  entries: RadarEntry[];
  /** For each kind with no vein in range: its nearest vein up to the far radius. */
  beyond: RadarBeyond[];
}

/** The block of a loaded chunk, or null where the chunk is not loaded (then the seed counts). */
export type BlockProbe = (x: number, y: number, z: number) => number | null;

/**
 * Whether a listed loot chest still counts (Phase 8 part B3b): its cell holds a chest and
 * the chest is not empty. Without a probe every listed chest counts.
 */
export type ChestProbe = (x: number, y: number, z: number) => boolean;

export interface ScanInput {
  index: VeinIndex;
  /** The feet cell (floored). */
  x: number;
  y: number;
  z: number;
  probe: BlockProbe;
  kinds: readonly MapLayer[];
  perKind: number;
  radius: number;
  farRadius: number;
  /**
   * The places of the world; place kinds in `kinds` give nothing without it, or where the
   * generator has none (versions 1 and 2).
   */
  places?: PlaceIndex | null;
  /** Places per place kind (default `perKind`) and their far radius (default `farRadius`). */
  placesPerKind?: number;
  /** Horizontal reach of the place kinds (Map 1a: up to the zoom; default `radius`). */
  placeRadius?: number;
  placeFarRadius?: number;
  /** Hides emptied or broken loot chests (the Chest kind). */
  chests?: ChestProbe;
  /**
   * Map 1b: the world's camp planner; the animal camp layers (`camps`) list its natural
   * animal camps (the spawn camp too) with the places' numbers. None: no camps.
   */
  camps?: CampPlanner | null;
  /** Animal camps per layer (default `placesPerKind`). */
  campsPerKind?: number;
}

/** The hint of a vein at 3D distance `dist` and height difference `dy`. */
export function hintOf(dist: number, dy: number): RadarHint {
  if (dist > RADAR_COARSE_DIST) return 'none';
  if (dist > RADAR_EXACT_DIST) {
    if (dy > RADAR_LEVEL_DY) return { coarse: 'up' };
    if (dy < -RADAR_LEVEL_DY) return { coarse: 'down' };
    return { coarse: 'level' };
  }
  return { exact: dy };
}

/** The short label beside a symbol: "", "↑", "=", "↓", "5↓", "2↑", "=" (exact 0). */
export function hintLabel(hint: RadarHint): string {
  if (hint === 'none') return '';
  if ('coarse' in hint) return hint.coarse === 'up' ? '↑' : hint.coarse === 'down' ? '↓' : '=';
  if (hint.exact === 0) return '=';
  return `${Math.abs(hint.exact)}${hint.exact < 0 ? '↓' : '↑'}`;
}

// Scratch state of one scan: the best cell of the vein being looked at.
let bestD2 = 0;
let bestDx = 0;
let bestDy = 0;
let bestDz = 0;

/** Lexicographic order of (d², dy, dx, dz): the deterministic "nearer". */
function nearer(
  d2: number,
  dy: number,
  dx: number,
  dz: number,
  ed2: number,
  edy: number,
  edx: number,
  edz: number,
): boolean {
  if (d2 !== ed2) return d2 < ed2;
  if (dy !== edy) return dy < edy;
  if (dx !== edx) return dx < edx;
  return dz < edz;
}

/**
 * Finds the vein's nearest counting cell (into the `best…` scratch): a cell counts if the
 * probe shows the kind's block, or the probe knows nothing (null). False: none counts.
 */
function nearestCell(
  cells: Int32Array,
  from: number,
  to: number,
  block: number,
  input: ScanInput,
): boolean {
  let found = false;
  for (let c = from; c < to; c++) {
    const x = cells[c * 3];
    const y = cells[c * 3 + 1];
    const z = cells[c * 3 + 2];
    const seen = input.probe(x, y, z);
    if (seen !== null && seen !== block) continue;
    const dx = x - input.x;
    const dy = y - input.y;
    const dz = z - input.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (!found || nearer(d2, dy, dx, dz, bestD2, bestDy, bestDx, bestDz)) {
      found = true;
      bestD2 = d2;
      bestDx = dx;
      bestDy = dy;
      bestDz = dz;
    }
  }
  return found;
}

/** Up to `perKind` nearest of one kind, kept sorted in small typed arrays. */
class TopList {
  readonly d2: Float64Array;
  readonly dx: Int32Array;
  readonly dy: Int32Array;
  readonly dz: Int32Array;
  /** Place kinds: 1 for a guarded chest. */
  readonly flag: Uint8Array;
  size = 0;

  constructor(readonly capacity: number) {
    this.d2 = new Float64Array(capacity);
    this.dx = new Int32Array(capacity);
    this.dy = new Int32Array(capacity);
    this.dz = new Int32Array(capacity);
    this.flag = new Uint8Array(capacity);
  }

  offer(d2: number, dx: number, dy: number, dz: number, flag = 0): void {
    let i = this.size;
    if (i === this.capacity) {
      const last = i - 1;
      if (!nearer(d2, dy, dx, dz, this.d2[last], this.dy[last], this.dx[last], this.dz[last]))
        return;
      i = last;
    } else {
      this.size++;
    }
    while (
      i > 0 &&
      nearer(d2, dy, dx, dz, this.d2[i - 1], this.dy[i - 1], this.dx[i - 1], this.dz[i - 1])
    ) {
      this.d2[i] = this.d2[i - 1];
      this.dx[i] = this.dx[i - 1];
      this.dy[i] = this.dy[i - 1];
      this.dz[i] = this.dz[i - 1];
      this.flag[i] = this.flag[i - 1];
      i--;
    }
    this.d2[i] = d2;
    this.dx[i] = dx;
    this.dy[i] = dy;
    this.dz[i] = dz;
    this.flag[i] = flag;
  }
}

/**
 * Walks the veins of `block` whose origin column lies within `reach` blocks (horizontally,
 * by columns) of the feet and offers each vein's nearest counting cell to `accept`.
 * Columns go in square rings outward from the feet's column, and a column whose veins
 * cannot come nearer than `limit()` (a d² that only shrinks) is skipped: once the list is
 * full, the far columns cost nothing. The skip is exact (a strict lower bound), so the
 * result equals a walk over every column (Map 1a AC3.2: ores to 96).
 */
function eachVein(
  input: ScanInput,
  block: number,
  reach: number,
  limit: () => number,
  accept: (horizontal2: number) => void,
): void {
  const c0x = VeinIndex.cellOf(input.x - reach - VEIN_REACH);
  const c1x = VeinIndex.cellOf(input.x + reach + VEIN_REACH);
  const c0z = VeinIndex.cellOf(input.z - reach - VEIN_REACH);
  const c1z = VeinIndex.cellOf(input.z + reach + VEIN_REACH);
  const pcx = VeinIndex.cellOf(input.x);
  const pcz = VeinIndex.cellOf(input.z);
  const rings = Math.max(pcx - c0x, c1x - pcx, pcz - c0z, c1z - pcz);
  const gap = reach + VEIN_REACH;
  for (let k = 0; k <= rings; k++) {
    // Every column of ring k lies at least this far from the feet on one axis, and a vein's
    // cells at most VEIN_REACH nearer than its column.
    const ringGap = Math.max(0, (k - 1) * ORE_CELL + 1 - VEIN_REACH);
    if (ringGap * ringGap > limit()) return;
    const z0 = Math.max(pcz - k, c0z);
    const z1 = Math.min(pcz + k, c1z);
    for (let cz = z0; cz <= z1; cz++) {
      const edge = cz === pcz - k || cz === pcz + k;
      const step = edge ? 1 : 2 * k;
      for (let cx = pcx - k; cx <= pcx + k; cx += step) {
        if (cx < c0x || cx > c1x) continue;
        visitColumn(input, block, cx, cz, gap, limit, accept);
      }
    }
  }
}

/** One cell column of `eachVein`: its veins of `block`, unless none can count. */
function visitColumn(
  input: ScanInput,
  block: number,
  cx: number,
  cz: number,
  gap: number,
  limit: () => number,
  accept: (horizontal2: number) => void,
): void {
  // The nearest point of the column, by columns; beyond the reach no vein can count.
  const nz = Math.max(0, cz * ORE_CELL - input.z, input.z - (cz + 1) * ORE_CELL + 1);
  const nx = Math.max(0, cx * ORE_CELL - input.x, input.x - (cx + 1) * ORE_CELL + 1);
  if (nx * nx + nz * nz > gap * gap) return;
  const bx = Math.max(0, nx - VEIN_REACH);
  const bz = Math.max(0, nz - VEIN_REACH);
  if (bx * bx + bz * bz > limit()) return;
  const column = input.index.column(cx, cz);
  scanStats.columns++;
  scanStats.veins += column.count;
  for (let v = 0; v < column.count; v++) {
    if (column.blocks[v] !== block) continue;
    if (!nearestCell(column.cells, column.starts[v], column.starts[v + 1], block, input)) continue;
    accept(bestDx * bestDx + bestDz * bestDz);
  }
}

/**
 * Work counters of the scan (docs/test-tiers.md, "Counters"): scans, ore cell columns
 * looked at and the veins in them. Once per scan and per column, never per cell.
 */
export const scanStats = { scans: 0, columns: 0, veins: 0 };

export function resetScanStats(): void {
  scanStats.scans = 0;
  scanStats.columns = 0;
  scanStats.veins = 0;
}

/** The radar's scan: per kind the `perKind` nearest veins in range, and `beyond` for the rest. */
export function scanRadar(input: ScanInput): RadarScan {
  scanStats.scans++;
  const entries: RadarEntry[] = [];
  const beyond: RadarBeyond[] = [];
  const r2 = input.radius * input.radius;
  const far2 = input.farRadius * input.farRadius;
  // The animal camps around, listed once for every camp layer of this scan.
  let camps: readonly Camp[] | undefined;
  for (const kind of input.kinds) {
    // Layers of the map context (spawn, borders, self) have nothing to scan.
    if (kind.source === 'camps') {
      camps ??= campsAround(input);
      scanCamps(input, kind, camps, entries, beyond);
      continue;
    }
    if (kind.source !== 'veins' && kind.source !== 'places') continue;
    if (kind.source === 'places') {
      scanPlaces(input, kind, entries, beyond);
      continue;
    }
    const top = new TopList(input.perKind);
    const topLimit = (): number => (top.size === top.capacity ? top.d2[top.size - 1] : Infinity);
    eachVein(input, kind.block, input.radius, topLimit, (h2) => {
      if (h2 <= r2) top.offer(bestD2, bestDx, bestDy, bestDz);
    });
    for (let i = 0; i < top.size; i++) {
      const dist = Math.sqrt(top.d2[i]);
      entries.push({
        kind: kind.key,
        dx: top.dx[i],
        dy: top.dy[i],
        dz: top.dz[i],
        dist,
        hint: hintOf(dist, top.dy[i]),
      });
    }
    if (top.size > 0) continue;
    const nearest = new TopList(1);
    const nearestLimit = (): number => (nearest.size > 0 ? nearest.d2[0] : far2);
    eachVein(input, kind.block, input.farRadius, nearestLimit, () => {
      if (bestD2 <= far2) nearest.offer(bestD2, bestDx, bestDy, bestDz);
    });
    if (nearest.size > 0) {
      beyond.push({
        kind: kind.key,
        dx: nearest.dx[0],
        dz: nearest.dz[0],
        dist: Math.sqrt(nearest.d2[0]),
      });
    }
  }
  return { entries, beyond };
}

/**
 * One place kind: the nearest places whose horizontal distance is at most the radius, by
 * 3D distance from the feet cell (the same order as veins); with none in range, `beyond`
 * for the nearest up to the place far radius. Places are permanent, except chests, which
 * count only while the chest probe says so.
 */
function scanPlaces(
  input: ScanInput,
  kind: MapLayer,
  entries: RadarEntry[],
  beyond: RadarBeyond[],
): void {
  const places = input.places;
  if (!places?.hasPlaces) return;
  const radius = input.placeRadius ?? input.radius;
  const r2 = radius * radius;
  const farRadius = Math.max(input.placeFarRadius ?? input.farRadius, radius);
  const far2 = farRadius * farRadius;
  const top = new TopList(input.placesPerKind ?? input.perKind);
  const nearest = new TopList(1);
  // A region whose nearest column lies farther (horizontally) than this cannot change the
  // result: past a full list's last entry; past the radius once any place is in range (then
  // `beyond` is not used); else past the nearest one so far, or the far radius.
  const limit = (): number => {
    if (top.size === top.capacity) return top.d2[top.size - 1];
    if (top.size > 0) return r2;
    return nearest.size > 0 ? nearest.d2[0] : far2;
  };
  eachRegion(input, farRadius, limit, (place) => {
    if (place.kind !== kind.key) return;
    const dx = place.x - input.x;
    const dy = place.y - input.y;
    const dz = place.z - input.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    const inRange = dx * dx + dz * dz <= r2;
    const list = inRange ? top : nearest;
    if (!inRange && d2 > far2) return;
    // Only a place that would enter its list asks the chest probe (a world lookup).
    const last = list.size - 1;
    if (
      list.size === list.capacity &&
      !nearer(d2, dy, dx, dz, list.d2[last], list.dy[last], list.dx[last], list.dz[last])
    ) {
      return;
    }
    if (place.kind === 'chest' && input.chests && !input.chests(place.x, place.y, place.z)) {
      return;
    }
    list.offer(d2, dx, dy, dz, place.guarded ? 1 : 0);
  });
  for (let i = 0; i < top.size; i++) {
    const dist = Math.sqrt(top.d2[i]);
    const entry: RadarEntry = {
      kind: kind.key,
      dx: top.dx[i],
      dy: top.dy[i],
      dz: top.dz[i],
      dist,
      hint: hintOf(dist, top.dy[i]),
    };
    if (top.flag[i] === 1) entry.guarded = true;
    entries.push(entry);
  }
  if (top.size === 0 && nearest.size > 0) {
    const far: RadarBeyond = {
      kind: kind.key,
      dx: nearest.dx[0],
      dz: nearest.dz[0],
      dist: Math.sqrt(nearest.d2[0]),
    };
    if (nearest.flag[0] === 1) far.guarded = true;
    beyond.push(far);
  }
}

/** The far radius of the place and camp layers (never below their radius). */
function placeFar(input: ScanInput): number {
  return Math.max(input.placeFarRadius ?? input.farRadius, input.placeRadius ?? input.radius);
}

/**
 * The natural animal camps whose centre lies in the square of the place far radius around
 * the feet (Map 1b): the planner's cell cache keeps this cheap (no cache of its own).
 */
function campsAround(input: ScanInput): readonly Camp[] {
  const planner = input.camps;
  if (!planner) return [];
  const far = placeFar(input);
  const out: Camp[] = [];
  planner.animalCampsIn(input.x - far, input.z - far, input.x + far, input.z + far, out);
  return out;
}

/**
 * One animal camp layer (Map 1b): the camps of its species like places (horizontal reach
 * the place radius, nearest by 3D distance from the feet cell to one above the centre's
 * surface, `beyond` up to the place far radius). Camps are permanent: no probe.
 */
function scanCamps(
  input: ScanInput,
  kind: MapLayer,
  camps: readonly Camp[],
  entries: RadarEntry[],
  beyond: RadarBeyond[],
): void {
  const planner = input.camps;
  if (!planner || camps.length === 0) return;
  const radius = input.placeRadius ?? input.radius;
  const r2 = radius * radius;
  const far = placeFar(input);
  const far2 = far * far;
  const top = new TopList(input.campsPerKind ?? input.placesPerKind ?? input.perKind);
  const nearest = new TopList(1);
  for (const c of camps) {
    if (c.species !== kind.species) continue;
    const dx = c.x - input.x;
    const dy = planner.terrain.heightAt(c.x, c.z) + 1 - input.y;
    const dz = c.z - input.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (dx * dx + dz * dz <= r2) top.offer(d2, dx, dy, dz);
    else if (d2 <= far2) nearest.offer(d2, dx, dy, dz);
  }
  for (let i = 0; i < top.size; i++) {
    const dist = Math.sqrt(top.d2[i]);
    entries.push({
      kind: kind.key,
      dx: top.dx[i],
      dy: top.dy[i],
      dz: top.dz[i],
      dist,
      hint: hintOf(dist, top.dy[i]),
    });
  }
  if (top.size === 0 && nearest.size > 0) {
    beyond.push({
      kind: kind.key,
      dx: nearest.dx[0],
      dz: nearest.dz[0],
      dist: Math.sqrt(nearest.d2[0]),
    });
  }
}

/**
 * The places of every `PLACE_REGION` square within `reach` columns (a square) of the feet,
 * in square rings outward; a region whose nearest column lies farther than `limit()` (a
 * horizontal d², which only shrinks) is skipped, the rest once a whole ring is. Exact like
 * `eachVein`: a skipped place could not have entered the result.
 */
function eachRegion(
  input: ScanInput,
  reach: number,
  limit: () => number,
  visit: (place: RadarPlace) => void,
): void {
  const places = input.places;
  if (!places) return;
  const r0x = Math.floor((input.x - reach) / PLACE_REGION);
  const r1x = Math.floor((input.x + reach) / PLACE_REGION);
  const r0z = Math.floor((input.z - reach) / PLACE_REGION);
  const r1z = Math.floor((input.z + reach) / PLACE_REGION);
  const prx = Math.floor(input.x / PLACE_REGION);
  const prz = Math.floor(input.z / PLACE_REGION);
  const rings = Math.max(prx - r0x, r1x - prx, prz - r0z, r1z - prz);
  for (let k = 0; k <= rings; k++) {
    const ringGap = Math.max(0, (k - 1) * PLACE_REGION + 1);
    if (ringGap * ringGap > limit()) return;
    const z0 = Math.max(prz - k, r0z);
    const z1 = Math.min(prz + k, r1z);
    for (let rz = z0; rz <= z1; rz++) {
      const step = rz === prz - k || rz === prz + k ? 1 : 2 * k;
      for (let rx = prx - k; rx <= prx + k; rx += step) {
        if (rx < r0x || rx > r1x) continue;
        const nz = Math.max(0, rz * PLACE_REGION - input.z, input.z - (rz + 1) * PLACE_REGION + 1);
        const nx = Math.max(0, rx * PLACE_REGION - input.x, input.x - (rx + 1) * PLACE_REGION + 1);
        if (nx * nx + nz * nz > limit()) continue;
        for (const place of places.region(rx, rz)) visit(place);
      }
    }
  }
}

/**
 * The chest probe of a world: the cell's block (a loaded chunk's, else its edit; no edit
 * means the generated chest is there) is a chest, and its state (stored, else the derived
 * loot, never empty) holds an item. Guests hold the whole world's edits and states, so they agree.
 */
export function worldChestProbe(world: World): ChestProbe {
  return (x, y, z) => {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    let block: number = Block.CHEST;
    if (world.getChunk(cx, cz)) block = world.getBlock(x, y, z);
    else {
      const edit = world.edits
        .get(chunkKey(cx, cz))
        ?.get(blockIndex(x - cx * CHUNK_SIZE, y, z - cz * CHUNK_SIZE));
      if (edit !== undefined) block = edit;
    }
    if (block !== Block.CHEST) return false;
    // Without a stored state a listed chest holds its derived loot, which is never empty.
    const stored = world.storedState(x, y, z);
    return stored === null || stored.kind !== 'chest' || !isEmptyState(stored);
  };
}

/** The probe of a world: its block where the chunk is loaded, else null (the seed decides). */
export function worldProbe(world: World): BlockProbe {
  return (x, y, z) => {
    const chunk = world.getChunk(Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE));
    return chunk ? world.getBlock(x, y, z) : null;
  };
}
