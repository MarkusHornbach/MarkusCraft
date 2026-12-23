// World: the set of loaded chunks, block access in world coordinates, and the edit log.
import { CHUNK_SIZE, LIGHT_MAX, WORLD_HEIGHT } from '../game/config';
import { BLOCK_SOLID, Block } from './blocks';
import { type Chunk, blockIndex, chunkKey, createChunk, toChunkCoord, toLocalCoord } from './chunk';
import {
  type BlockState,
  type StateReader,
  type WorldStates,
  initialState,
  stateKindOf,
} from './blockState';
import { generateChunk, getTerrain } from './generation/terrain';
import { CLASSIC_GEN, type WorldGen } from './generation/worldOptions';
import { checkChunkLight } from './light/lightCheck';
import { lightChunk } from './light/lightChunk';
import { BLOCK_LIGHT, LIGHT_OPEN_SKY, type LightTables } from './light/lightRules';
import { changesLight, lightDifference, updateLight } from './light/lightUpdate';

/**
 * Told about every chunk whose mesh is out of date because light changed: a light value
 * in it or in a border cell its mesh reads. `lit` is false if the chunk lost its light
 * altogether and has to be lit again before it can be meshed.
 */
export type LightListener = (cx: number, cz: number, lit: boolean) => void;

export class World implements StateReader {
  readonly seed: number;
  /** The terrain generator (version and options) this world was created with. */
  readonly gen: WorldGen;
  private readonly chunks = new Map<string, Chunk>();
  /**
   * Player edits per chunk (block index → block id). Kept when a chunk unloads and
   * re-applied when it is generated again. This map is what saving writes.
   */
  readonly edits: Map<string, Map<number, number>>;
  /**
   * Block states per chunk (block index → state), for the whole world like `edits`: kept
   * when a chunk unloads, saved with the world, sent to joining guests (Phase 8 part B3a).
   */
  readonly states: WorldStates;
  /** States dropped because their cell's block has another kind (the F3 row). */
  droppedStates = 0;
  // One-entry cache: consecutive block reads usually hit the same chunk.
  private lastChunk: Chunk | null = null;
  /** Opacity and emission per block id. Tests swap in tables with emitters. */
  lightTables: LightTables = BLOCK_LIGHT;
  /**
   * Counts every change of the set of loaded chunks (generate, add, remove), so a reader
   * may cache chunk lookups between changes (the creatures' view, Phase 9 part A1).
   */
  chunkEpoch = 0;
  /** The last stamp given to `Chunk.changed`: never the same twice in one world. */
  private changes = 0;
  /** Set by the chunk manager, which remeshes what light changed. */
  onLightChange: LightListener | null = null;

  /**
   * `edits` and `states` are the saved edits and block states of a loaded world; the
   * world takes the maps over.
   */
  constructor(
    seed: number,
    gen: WorldGen = CLASSIC_GEN,
    edits: Map<string, Map<number, number>> = new Map(),
    states: WorldStates = new Map(),
  ) {
    this.seed = seed >>> 0;
    this.gen = gen;
    this.edits = edits;
    this.states = states;
  }

  /** Version of the terrain generator this world was created with. */
  get generatorVersion(): number {
    return this.gen.version;
  }

  get chunkCount(): number {
    return this.chunks.size;
  }

  allChunks(): IterableIterator<Chunk> {
    return this.chunks.values();
  }

  getChunk(cx: number, cz: number): Chunk | undefined {
    const last = this.lastChunk;
    if (last && last.cx === cx && last.cz === cz) return last;
    const chunk = this.chunks.get(chunkKey(cx, cz));
    if (chunk) this.lastChunk = chunk;
    return chunk;
  }

  hasChunk(cx: number, cz: number): boolean {
    return this.getChunk(cx, cz) !== undefined;
  }

  /** Generates the chunk (terrain plus recorded edits) and adds it to the world. */
  generate(cx: number, cz: number): Chunk {
    const existing = this.getChunk(cx, cz);
    if (existing) return existing;
    const chunk = createChunk(cx, cz, generateChunk(this.seed, cx, cz, this.gen));
    const edits = this.edits.get(chunkKey(cx, cz));
    if (edits) for (const [index, id] of edits) chunk.blocks[index] = id;
    this.dropStrayStates(chunkKey(cx, cz), chunk.blocks);
    this.chunks.set(chunkKey(cx, cz), chunk);
    this.chunkEpoch++;
    this.stamp(chunk);
    return chunk;
  }

  /** A loaded state on a cell whose block has another kind is dropped, and counted. */
  private dropStrayStates(key: string, blocks: Uint8Array): void {
    const states = this.states.get(key);
    if (!states) return;
    for (const [index, state] of states) {
      if (stateKindOf(blocks[index]) === state.kind) continue;
      states.delete(index);
      this.droppedStates++;
    }
    if (states.size === 0) this.states.delete(key);
  }

  /** Adds externally created chunk data (used by tests to build small worlds). */
  addChunk(chunk: Chunk): void {
    this.chunks.set(chunkKey(chunk.cx, chunk.cz), chunk);
    this.lastChunk = null;
    this.chunkEpoch++;
    this.stamp(chunk);
  }

  private stamp(chunk: Chunk): void {
    chunk.changed = ++this.changes;
  }

  removeChunk(cx: number, cz: number): void {
    this.chunks.delete(chunkKey(cx, cz));
    this.lastChunk = null;
    this.chunkEpoch++;
  }

  /**
   * Block id at world coordinates, for rendering and game logic: air above the world,
   * bedrock below it, and air in chunks that are not loaded.
   */
  getBlock(x: number, y: number, z: number): number {
    if (y >= WORLD_HEIGHT) return Block.AIR;
    if (y < 0) return Block.BEDROCK;
    const chunk = this.getChunk(toChunkCoord(x), toChunkCoord(z));
    if (!chunk) return Block.AIR;
    return chunk.blocks[blockIndex(toLocalCoord(x), y, toLocalCoord(z))];
  }

  /**
   * Solidity for physics. Unloaded chunks count as solid so the player can never fall
   * through terrain that has not been generated yet.
   */
  isSolidAt(x: number, y: number, z: number): boolean {
    return this.isSolidIn(BLOCK_SOLID, x, y, z);
  }

  /** `isSolidAt` with another solid table (`BLOCK_SOLID_PASSABLE_LEAVES` for movement). */
  isSolidIn(table: Uint8Array, x: number, y: number, z: number): boolean {
    if (y >= WORLD_HEIGHT) return false;
    if (y < 0) return true;
    const chunk = this.getChunk(toChunkCoord(x), toChunkCoord(z));
    if (!chunk) return true;
    return table[chunk.blocks[blockIndex(toLocalCoord(x), y, toLocalCoord(z))]] === 1;
  }

  isWaterAt(x: number, y: number, z: number): boolean {
    return this.getBlock(x, y, z) === Block.WATER;
  }

  /**
   * Sets a block and records the edit. Works for unloaded chunks too (the edit is applied
   * when the chunk is generated). The stored light is brought up to date and the chunks it
   * changed in are reported to `onLightChange`. Returns false outside the vertical range.
   * With `later` no light is worked out: it is told the lit chunks to `light` again, the nearest
   * first (Story 3 H2, the host's side world).
   */
  setBlock(
    x: number,
    y: number,
    z: number,
    id: number,
    later: ((cx: number, cz: number) => void) | null = null,
  ): boolean {
    if (y < 0 || y >= WORLD_HEIGHT) return false;
    const cx = toChunkCoord(x);
    const cz = toChunkCoord(z);
    const lx = toLocalCoord(x);
    const lz = toLocalCoord(z);
    const index = blockIndex(lx, y, lz);
    const key = chunkKey(cx, cz);
    let edits = this.edits.get(key);
    if (!edits) {
      edits = new Map();
      this.edits.set(key, edits);
    }
    edits.set(index, id);
    // A state lives only in a cell of its kind: another block takes it away.
    const states = this.states.get(key);
    const state = states?.get(index);
    if (states && state && stateKindOf(id) !== state.kind) {
      states.delete(index);
      if (states.size === 0) this.states.delete(key);
    }
    const chunk = this.getChunk(cx, cz);
    if (!chunk) {
      // Light of chunks around it may depend on the block; it cannot be worked out now.
      this.relightAround(cx, cz);
      return true;
    }
    const old = chunk.blocks[index];
    chunk.blocks[index] = id;
    this.stamp(chunk);
    if (!changesLight(old, id, this.lightTables)) return true;
    if (later) {
      this.nameStale(x, z, later);
      return true;
    }
    if (!this.allLit(cx, cz)) {
      this.relightAround(cx, cz);
      return true;
    }
    const mask = updateLight(
      (dx, dz) => this.getChunk(cx + dx, cz + dz)?.blocks ?? null,
      (dx, dz) => this.getChunk(cx + dx, cz + dz)?.light ?? null,
      lx,
      y,
      lz,
      old,
      this.lightTables,
    );
    this.reportLight(cx, cz, mask);
    return true;
  }

  // --- block state -----------------------------------------------------------------------

  /** The stored state of a cell, or null; does not look at the block. */
  storedState(x: number, y: number, z: number): BlockState | null {
    if (y < 0 || y >= WORLD_HEIGHT) return null;
    const states = this.states.get(chunkKey(toChunkCoord(x), toChunkCoord(z)));
    return states?.get(blockIndex(toLocalCoord(x), y, toLocalCoord(z))) ?? null;
  }

  /**
   * The state of a cell for game logic: the stored one, or the initial one of its block
   * (an empty chest); null for a block without state, also in a chunk that is not loaded.
   */
  getState(x: number, y: number, z: number): BlockState | null {
    return this.stateFor(this.getBlock(x, y, z), x, y, z);
  }

  /** The state of a cell whose block the caller knows (the host's far reader). */
  stateFor(block: number, x: number, y: number, z: number): BlockState | null {
    const kind = stateKindOf(block);
    if (kind === null) return null;
    const stored = this.storedState(x, y, z);
    if (stored && stored.kind === kind) return stored;
    return initialState(block, x, y, z, getTerrain(this.seed, this.gen));
  }

  /**
   * Stores (or with null removes) the state of a cell. Called only by the sessions, after
   * the action's blocks (`pipeline.test.ts`). A state for a loaded cell whose block has
   * another kind is not stored. Never touches light. Returns whether it was stored.
   */
  setState(x: number, y: number, z: number, state: BlockState | null): boolean {
    if (y < 0 || y >= WORLD_HEIGHT) return false;
    const key = chunkKey(toChunkCoord(x), toChunkCoord(z));
    const index = blockIndex(toLocalCoord(x), y, toLocalCoord(z));
    let states = this.states.get(key);
    if (state === null) {
      states?.delete(index);
      if (states && states.size === 0) this.states.delete(key);
      return true;
    }
    const chunk = this.getChunk(toChunkCoord(x), toChunkCoord(z));
    if (chunk && stateKindOf(chunk.blocks[index]) !== state.kind) return false;
    if (!states) {
      states = new Map();
      this.states.set(key, states);
    }
    states.set(index, state);
    return true;
  }

  // --- light ---------------------------------------------------------------------------

  /** Whether the chunk and its eight neighbours are generated: then it can be lit. */
  canLight(cx: number, cz: number): boolean {
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) if (!this.hasChunk(cx + dx, cz + dz)) return false;
    }
    return true;
  }

  /** Whether the chunk and its eight neighbours are lit: then it can be meshed. */
  allLit(cx: number, cz: number): boolean {
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) if (!this.getChunk(cx + dx, cz + dz)?.light) return false;
    }
    return true;
  }

  /** The lighting job: works out the light of a chunk from scratch and stores it. */
  light(cx: number, cz: number): void {
    const chunk = this.getChunk(cx, cz);
    if (!chunk || !this.canLight(cx, cz)) throw new Error(`Chunk ${cx},${cz} cannot be lit yet`);
    chunk.light = this.lightFromScratch(cx, cz);
    this.stamp(chunk);
  }

  /** Takes the light of a chunk that lost a neighbour: it cannot follow edits any more. */
  unlight(cx: number, cz: number): void {
    const chunk = this.getChunk(cx, cz);
    if (!chunk?.light) return;
    chunk.light = null;
    this.stamp(chunk);
    this.onLightChange?.(cx, cz, false);
  }

  private lightFromScratch(cx: number, cz: number): Uint8Array {
    return lightChunk(
      (dx, dz) => this.getChunk(cx + dx, cz + dz)?.blocks ?? null,
      this.lightTables,
    );
  }

  /**
   * After an edit in chunk (cx, cz) that the quick update cannot handle because not all
   * nine chunks are lit: every lit chunk around is worked out again, or loses its light
   * if a chunk it depends on is missing.
   */
  private relightAround(cx: number, cz: number): void {
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const chunk = this.getChunk(cx + dx, cz + dz);
        if (!chunk?.light) continue;
        this.stamp(chunk);
        if (this.canLight(chunk.cx, chunk.cz)) {
          const fresh = this.lightFromScratch(chunk.cx, chunk.cz);
          const mask = lightDifference(chunk.light, fresh);
          chunk.light = fresh;
          this.reportLight(chunk.cx, chunk.cz, mask);
        } else {
          chunk.light = null;
          this.onLightChange?.(chunk.cx, chunk.cz, false);
        }
      }
    }
  }

  /** The lit chunks whose light an edit at (x, z) can change, the nearest first. */
  private nameStale(x: number, z: number, later: (cx: number, cz: number) => void): void {
    const cx = toChunkCoord(x);
    const cz = toChunkCoord(z);
    const lx = toLocalCoord(x);
    const lz = toLocalCoord(z);
    const gap = (d: number, l: number): number => (d < 0 ? l + 1 : d > 0 ? CHUNK_SIZE - l : 0);
    const stale: [far: number, cx: number, cz: number][] = [];
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const far = gap(dx, lx) + gap(dz, lz);
        if (far > LIGHT_MAX || !this.getChunk(cx + dx, cz + dz)?.light) continue;
        stale.push([far, cx + dx, cz + dz]);
      }
    }
    stale.sort((a, b) => a[0] - b[0]);
    for (const [, sx, sz] of stale) later(sx, sz);
  }

  /** Reports the chunks named by a mask of `updateLight`, around chunk (cx, cz). */
  private reportLight(cx: number, cz: number, mask: number): void {
    if (mask === 0) return;
    for (let g = 0; g < 9; g++) {
      if (!(mask & (1 << g))) continue;
      const x = cx + (g % 3) - 1;
      const z = cz + Math.floor(g / 3) - 1;
      const chunk = this.getChunk(x, z);
      if (chunk) this.stamp(chunk);
      this.onLightChange?.(x, z, true);
    }
  }

  /**
   * Packed light (see `packLight`) of a cell: open sky above the world, nothing below it,
   * and null in a chunk that is not lit.
   */
  getLight(x: number, y: number, z: number): number | null {
    if (y >= WORLD_HEIGHT) return LIGHT_OPEN_SKY;
    if (y < 0) return 0;
    const light = this.getChunk(toChunkCoord(x), toChunkCoord(z))?.light;
    if (!light) return null;
    return light[blockIndex(toLocalCoord(x), y, toLocalCoord(z))];
  }

  get litCount(): number {
    let count = 0;
    for (const chunk of this.chunks.values()) if (chunk.light) count++;
    return count;
  }

  /**
   * The block at a cell as it is or would be, without loading its chunk (Camp 1b: the respawn
   * stand beside a far campfire). `cache` holds the chunks generated on the side.
   */
  peekBlock(x: number, y: number, z: number, cache: Map<string, Uint8Array>): number {
    if (y >= WORLD_HEIGHT) return Block.AIR;
    if (y < 0) return Block.BEDROCK;
    const blocks = this.blocksOf(toChunkCoord(x), toChunkCoord(z), cache);
    return blocks[blockIndex(toLocalCoord(x), y, toLocalCoord(z))];
  }

  /** Blocks of a chunk as they are or would be: generated on the side if not loaded. */
  private blocksOf(cx: number, cz: number, cache: Map<string, Uint8Array>): Uint8Array {
    const loaded = this.getChunk(cx, cz);
    if (loaded) return loaded.blocks;
    const key = chunkKey(cx, cz);
    let blocks = cache.get(key);
    if (!blocks) {
      blocks = generateChunk(this.seed, cx, cz, this.gen);
      const edits = this.edits.get(key);
      if (edits) for (const [index, id] of edits) blocks[index] = id;
      cache.set(key, blocks);
    }
    return blocks;
  }

  /**
   * Light of a chunk for checksums: the stored light, or the light it would have if the
   * chunk is not lit. Loads nothing into the world.
   */
  lightOf(cx: number, cz: number): Uint8Array {
    const stored = this.getChunk(cx, cz)?.light;
    if (stored) return stored;
    const cache = new Map<string, Uint8Array>();
    return lightChunk((dx, dz) => this.blocksOf(cx + dx, cz + dz, cache), this.lightTables);
  }

  /**
   * The invariant of the light: counts the cells of all lit chunks whose stored light
   * differs from what the slow reference works out from the blocks. 0 is correct. Slow.
   */
  verifyLight(): number {
    const cache = new Map<string, Uint8Array>();
    let wrong = 0;
    for (const chunk of this.chunks.values()) {
      const light = chunk.light;
      if (!light) continue;
      const expected = checkChunkLight(
        (dx, dz) => this.blocksOf(chunk.cx + dx, chunk.cz + dz, cache),
        this.lightTables,
      );
      for (let i = 0; i < expected.length; i++) if (light[i] !== expected[i]) wrong++;
    }
    return wrong;
  }

  /** Y of the highest block in the column that is neither air nor leaves, or -1. */
  surfaceY(x: number, z: number): number {
    for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
      const id = this.getBlock(x, y, z);
      if (id !== Block.AIR && id !== Block.LEAVES) return y;
    }
    return -1;
  }
}

/**
 * Chunks whose mesh depends on block (x, z): its own chunk, plus the neighbours when the
 * block lies on a chunk border (including diagonal ones, which ambient occlusion reads).
 */
export function chunksAffectedByEdit(x: number, z: number): { cx: number; cz: number }[] {
  const cx = toChunkCoord(x);
  const cz = toChunkCoord(z);
  const lx = toLocalCoord(x);
  const lz = toLocalCoord(z);
  const dxs = lx === 0 ? [0, -1] : lx === CHUNK_SIZE - 1 ? [0, 1] : [0];
  const dzs = lz === 0 ? [0, -1] : lz === CHUNK_SIZE - 1 ? [0, 1] : [0];
  const result: { cx: number; cz: number }[] = [];
  for (const dz of dzs) for (const dx of dxs) result.push({ cx: cx + dx, cz: cz + dz });
  return result;
}
