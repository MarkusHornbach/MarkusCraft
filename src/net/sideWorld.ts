// The host's second, lit world (Story 3 H2): the chunks of the dark areas only a guest is near.
import { CHUNK_SIZE, SIDE_WORLD_DROP_MS, SIDE_WORLD_RADIUS } from '../game/config';
import { planar } from '../creatures/brain';
import { type CreatureWorld, creatureWorldOf } from '../creatures/creaturePhysics';
import type { PlacedDark } from '../enemies/darkPack';
import { type Chunk, toChunkCoord } from '../world/chunk';
import { World } from '../world/World';

/** A dark area as the side world serves it. */
interface Site {
  readonly place: PlacedDark;
  /** The area's box (blocks, inclusive) and the chunks it lies in. */
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
  readonly cx0: number;
  readonly cz0: number;
  readonly cx1: number;
  readonly cz1: number;
  /** When a guest last needed it, and whether its chunks are (being) held. */
  neededMs: number;
  held: boolean;
  /** Where the area is read from this tick. */
  view: CreatureWorld;
}

/** A guest's place. */
export interface SideGuest {
  readonly x: number;
  readonly z: number;
}

/** The same blocks and light, the stamps moved to a row of their own: `2 n + side`. */
function stamped(view: CreatureWorld, side: 0 | 1): CreatureWorld {
  return {
    ...view,
    changedAt: (cx, cz) => {
      const at = view.changedAt?.(cx, cz) ?? -1;
      return at < 0 ? -1 : at * 2 + side;
    },
  };
}

function siteOf(place: PlacedDark, view: CreatureWorld): Site {
  const { ground } = place;
  const x0 = Math.min(...ground.map((b) => b.from[0]));
  const z0 = Math.min(...ground.map((b) => b.from[2]));
  const x1 = Math.max(...ground.map((b) => b.to[0]));
  const z1 = Math.max(...ground.map((b) => b.to[2]));
  const [cx0, cz0, cx1, cz1] = [x0, z0, x1, z1].map((v) => Math.floor(v / CHUNK_SIZE));
  return { place, x0, z0, x1, z1, cx0, cz0, cx1, cz1, neededMs: -Infinity, held: false, view };
}

/**
 * Each dark area is read wholly from the host's own world while that has every chunk of it lit,
 * else wholly from here. Here a chunk is generated or lit per tick, for the areas a guest is
 * near and the host's world does not serve; one ring of chunks around them makes the light right.
 */
export class SideWorld {
  /** Shares the edits of the host's world. It is kept when its chunks go: stamps never repeat. */
  readonly world: World;
  /** Chunks generated and lit so far, again after an edit too (the brake). */
  jobs = 0;
  private readonly own: CreatureWorld;
  private readonly side: CreatureWorld;
  private sites: Site[] = [];
  /** Lit chunks an edit made stale, by key: each is lit again in a tick of its own. */
  private readonly stale = new Map<string, readonly [cx: number, cz: number]>();

  constructor(host: World) {
    this.world = new World(host.seed, host.gen, host.edits);
    this.world.lightTables = host.lightTables;
    this.own = stamped(creatureWorldOf(host), 0);
    this.side = stamped(creatureWorldOf(this.world), 1);
  }

  /** The story's dark areas; chunks held for areas that are gone go with them. */
  setAreas(areas: readonly PlacedDark[]): void {
    this.sites = areas.map(
      (place) => this.sites.find((s) => s.place === place) ?? siteOf(place, this.own),
    );
    this.dropUnheld();
  }

  /** What the pack of an area reads this tick. */
  viewOf(area: number): CreatureWorld {
    return this.sites.find((s) => s.place.id === area)?.view ?? this.own;
  }

  /** A chunk held here, or undefined. */
  getChunk(cx: number, cz: number): Chunk | undefined {
    return this.world.chunkCount > 0 ? this.world.getChunk(cx, cz) : undefined;
  }

  /** Packed light of a cell held here (Story 3 A2); null: not lit, or an edit made it out of date. */
  getLight(x: number, y: number, z: number): number | null {
    if (this.world.chunkCount === 0) return null;
    if (this.stale.size > 0 && this.stale.has(`${toChunkCoord(x)},${toChunkCoord(z)}`)) return null;
    return this.world.getLight(x, y, z);
  }

  /** Before each creature tick at the host's clock: at most one chunk generated or lit. */
  tick(nowMs: number, guests: readonly SideGuest[]): void {
    let worked = this.relight();
    let dropped = false;
    for (const s of this.sites) {
      const own = this.lit(s, this.own);
      const near = guests.some((g) => distance(s, g) <= SIDE_WORLD_RADIUS);
      // Once held it stays while a guest is near: the host may walk away again.
      if (near && (s.held || !own)) {
        s.neededMs = nowMs;
        s.held = true;
        worked ||= this.work(s);
      } else if (s.held && nowMs - s.neededMs >= SIDE_WORLD_DROP_MS) {
        s.held = false;
        dropped = true;
      }
      s.view = !own && s.held && this.lit(s, this.side) ? this.side : this.own;
    }
    if (dropped) this.dropUnheld();
  }

  /**
   * A block of the room was set: a chunk held here follows. Its light follows at once where the
   * quick update can do it, else chunk by chunk in the next ticks, the nearest first.
   */
  noteEdit(x: number, y: number, z: number, id: number): void {
    if (this.world.chunkCount === 0) return;
    const quick = this.stale.size === 0 && this.world.allLit(toChunkCoord(x), toChunkCoord(z));
    this.world.setBlock(x, y, z, id, quick ? null : this.noteStale);
  }

  private readonly noteStale = (cx: number, cz: number): void => {
    this.stale.set(`${cx},${cz}`, [cx, cz]);
  };

  /** Lights one stale chunk again; false without one. */
  private relight(): boolean {
    for (const [key, [cx, cz]] of this.stale) {
      this.stale.delete(key);
      if (!this.world.getChunk(cx, cz)?.light) continue;
      this.world.light(cx, cz);
      this.jobs++;
      return true;
    }
    return false;
  }

  private lit(s: Site, view: CreatureWorld): boolean {
    for (let cz = s.cz0; cz <= s.cz1; cz++)
      for (let cx = s.cx0; cx <= s.cx1; cx++)
        if ((view.changedAt?.(cx, cz) ?? -1) < 0) return false;
    return true;
  }

  /** The next chunk of a site: the ring and the area generated first, then the area lit. */
  private work(s: Site): boolean {
    for (let cz = s.cz0 - 1; cz <= s.cz1 + 1; cz++) {
      for (let cx = s.cx0 - 1; cx <= s.cx1 + 1; cx++) {
        if (this.side.isLoaded(cx, cz)) continue;
        this.world.generate(cx, cz);
        this.jobs++;
        return true;
      }
    }
    for (let cz = s.cz0; cz <= s.cz1; cz++) {
      for (let cx = s.cx0; cx <= s.cx1; cx++) {
        if ((this.side.changedAt?.(cx, cz) ?? -1) >= 0) continue;
        this.world.light(cx, cz);
        this.jobs++;
        return true;
      }
    }
    return false;
  }

  private dropUnheld(): void {
    const kept = this.sites.filter((s) => s.held);
    for (const { cx, cz } of [...this.world.allChunks()]) {
      const wanted = kept.some(
        (s) => cx >= s.cx0 - 1 && cx <= s.cx1 + 1 && cz >= s.cz0 - 1 && cz <= s.cz1 + 1,
      );
      if (!wanted) this.world.removeChunk(cx, cz);
    }
    // What stays as another area's ring keeps its light only with all its neighbours.
    for (const { cx, cz } of this.world.allChunks())
      if (!this.world.canLight(cx, cz)) this.world.unlight(cx, cz);
  }
}

/** Horizontal distance to the area's box, 0 inside, above and below it. */
function distance(s: Site, p: SideGuest): number {
  return planar(Math.max(s.x0 - p.x, 0, p.x - s.x1 - 1), Math.max(s.z0 - p.z, 0, p.z - s.z1 - 1));
}
