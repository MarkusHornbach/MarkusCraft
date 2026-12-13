// The places side of the radar (Phase 8 part B2b): mine shafts, cave entrances and (B3b)
// loot chests per region; on generator 4 also Snarlstump camps and guarded chests (9E1).
import { PLACE_INDEX_REGIONS, PLACE_REGION } from '../game/config';
import { type Camp, campPlanner } from '../creatures/camps';
import { getTerrain, type Place, type TerrainSource } from '../world/generation/terrain';
import type { WorldGen } from '../world/generation/worldOptions';

/** A place on the radar: the generator's places and (generator 4) the Snarlstump camps. */
export interface RadarPlace {
  kind: Place['kind'] | 'camp';
  /** A camp: its centre column, one above the surface (where its creatures stand). */
  x: number;
  y: number;
  z: number;
  /** A chest in a shaft with a guard camp (Phase 9 part E1). */
  guarded: boolean;
}

const NONE: readonly RadarPlace[] = [];

function regionKey(rx: number, rz: number): number {
  return (rx & 0xffff) * 0x10000 + (rz & 0xffff);
}

/**
 * The places of one seed and generator per `PLACE_REGION` square, from the generator's
 * `placesIn`. Places are permanent (a mined frame still marks its shaft); only chests are
 * checked against the world by the scan's `ChestProbe`. A bounded cache (oldest dropped); it
 * never changes results.
 */
export class PlaceIndex {
  readonly seed: number;
  readonly gen: WorldGen;
  private readonly terrain: TerrainSource;
  private readonly regions = new Map<number, readonly RadarPlace[]>();
  /** Regions worked out since the index was made (tests: the cache works). */
  built = 0;

  constructor(seed: number, gen: WorldGen) {
    this.seed = seed >>> 0;
    this.gen = gen;
    this.terrain = getTerrain(seed, gen);
  }

  /** False for generators without places (1 and 2): the radar shows no place kind. */
  get hasPlaces(): boolean {
    return this.terrain.placesIn !== undefined;
  }

  /**
   * True where the generator puts loot chests (version 4): the radar shows the Chest kind.
   * Story 1a: a story world over generator 2 has `lootAt` for its story chests, but no places.
   */
  get hasChests(): boolean {
    return this.terrain.lootAt !== undefined && this.hasPlaces;
  }

  /**
   * The places whose cell lies in region (rx, rz); with chests (generator 4) also the
   * Snarlstump camps whose centre lies in it, after the generator's places.
   */
  region(rx: number, rz: number): readonly RadarPlace[] {
    const placesIn = this.terrain.placesIn;
    if (!placesIn) return NONE;
    const key = regionKey(rx, rz);
    let places = this.regions.get(key);
    if (places) return places;
    if (this.regions.size >= PLACE_INDEX_REGIONS) {
      for (const oldest of this.regions.keys()) {
        this.regions.delete(oldest);
        break;
      }
    }
    this.built++;
    const listed: Place[] = [];
    const x0 = rx * PLACE_REGION;
    const z0 = rz * PLACE_REGION;
    const x1 = x0 + PLACE_REGION - 1;
    const z1 = z0 + PLACE_REGION - 1;
    placesIn.call(this.terrain, x0, z0, x1, z1, listed);
    const out: RadarPlace[] = [];
    const planner = this.hasChests ? campPlanner(this.seed, this.gen) : null;
    for (const p of listed) {
      const guarded = p.kind === 'chest' && planner?.guards.campAt(p.x, p.z) != null;
      out.push({ kind: p.kind, x: p.x, y: p.y, z: p.z, guarded });
    }
    // Kit 1a: a story world without natural camps lists none.
    if (planner?.natural) {
      const camps: Camp[] = [];
      planner.hostile.campsIn(x0, z0, x1, z1, camps);
      for (const c of camps) {
        const y = this.terrain.heightAt(c.x, c.z) + 1;
        out.push({ kind: 'camp', x: c.x, y, z: c.z, guarded: false });
      }
    }
    places = out.length > 0 ? out : NONE;
    this.regions.set(key, places);
    return places;
  }

  /** Calls `visit` for every place within `radius` columns (a square) of (x, z). */
  near(x: number, z: number, radius: number, visit: (place: RadarPlace) => void): void {
    if (!this.hasPlaces) return;
    const r0x = Math.floor((x - radius) / PLACE_REGION);
    const r1x = Math.floor((x + radius) / PLACE_REGION);
    const r0z = Math.floor((z - radius) / PLACE_REGION);
    const r1z = Math.floor((z + radius) / PLACE_REGION);
    for (let rz = r0z; rz <= r1z; rz++) {
      for (let rx = r0x; rx <= r1x; rx++) {
        for (const place of this.region(rx, rz)) visit(place);
      }
    }
  }
}
