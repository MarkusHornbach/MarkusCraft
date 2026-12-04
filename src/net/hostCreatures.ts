// The creatures of a room on its host (Phase 9 part A2): the one `CreatureSim`, stepped on
// the host's clock with every member's pose, a `CreatureWorld` over the host's chunks and
// `FarReader`, and per guest the `creatures` messages of its interest set.
import {
  AUTHORITY_CACHE_CHUNKS,
  CHUNK_SIZE,
  CREATURE_CATCH_UP_TICKS,
  CREATURE_FAR_RESERVE,
  CREATURE_GUEST_RADIUS,
  CREATURE_GUEST_SLACK,
  CREATURE_KEEPALIVE_MS,
  CREATURE_SEND_HZ,
  WORLD_HEIGHT,
} from '../game/config';
import { CREATURE_ROW_HURT, CreatureState, type PlayerPoint } from '../creatures/brain';
import type { CreatureReader } from '../hunting/attack';
import { PositionHistory } from '../hunting/history';
import { simReader } from '../hunting/simReader';
import { CREATURE_TICK_MS, type CreatureSim } from '../creatures/CreatureSim';
import type { CreatureWorld } from '../creatures/creaturePhysics';
import { BLOCK_SOLID, Block } from '../world/blocks';
import { blockIndex, toChunkCoord, toLocalCoord } from '../world/chunk';
import type { World } from '../world/World';
import type { FarReader } from './authority';
import {
  CREATURE_NUMBERS,
  type CreatureRow,
  type CreaturesMessage,
  type NetPose,
  yawToByte,
} from './protocol';

/** A player of the room as the creatures see it. */
export interface CreatureMember {
  id: number;
  pose: NetPose;
  /** A guest's render distance in chunks (from `hello`); null for the host's own player. */
  view: number | null;
}

/** Slots of the view's chunk cache (direct-mapped on the low bits of cx, cz). */
const SLOT_BITS = 3;
const SLOTS = 1 << (2 * SLOT_BITS);
const SLOT_MASK = (1 << SLOT_BITS) - 1;

/**
 * What the host's creatures know of the world. A chunk counts as loaded if the host has it
 * or it lies within a guest's render distance; blocks of a chunk the host has not loaded
 * come from `FarReader` (generated on the side, with the recorded edits).
 */
export class HostCreatureWorld implements CreatureWorld {
  readonly wakeBudget = AUTHORITY_CACHE_CHUNKS - CREATURE_FAR_RESERVE;
  private readonly keysX = new Int32Array(SLOTS);
  private readonly keysZ = new Int32Array(SLOTS);
  /** 0 empty, 1 the host's chunk, 2 a side copy. */
  private readonly kinds = new Uint8Array(SLOTS);
  private readonly blocks: (Uint8Array | null)[] = new Array<Uint8Array | null>(SLOTS).fill(null);
  private worldEpoch = -1;
  private readerEpoch = -1;
  /** Guests' chunks and render distances: cx, cz, view per guest. */
  private readonly guests = new Int32Array(64 * 3);
  private guestCount = 0;

  constructor(
    private readonly world: World,
    private readonly reader: FarReader,
  ) {}

  /** The guests' positions and render distances, before a tick. */
  setGuests(members: Iterable<CreatureMember>): void {
    let n = 0;
    for (const m of members) {
      if (m.view === null || n * 3 >= this.guests.length) continue;
      this.guests[n * 3] = toChunkCoord(m.pose.x);
      this.guests[n * 3 + 1] = toChunkCoord(m.pose.z);
      this.guests[n * 3 + 2] = m.view;
      n++;
    }
    this.guestCount = n;
  }

  isSolidAt(x: number, y: number, z: number): boolean {
    return BLOCK_SOLID[this.blockAt(x, y, z, Block.BEDROCK)] === 1;
  }

  isWaterAt(x: number, y: number, z: number): boolean {
    return this.blockAt(x, y, z, Block.AIR) === Block.WATER;
  }

  isLoaded(cx: number, cz: number): boolean {
    return this.hostHas(cx, cz) || this.nearGuest(cx, cz);
  }

  wakeCost(x: number, z: number, reach: number): number {
    const cx0 = Math.floor((x - reach) / CHUNK_SIZE);
    const cx1 = Math.floor((x + reach) / CHUNK_SIZE);
    const cz0 = Math.floor((z - reach) / CHUNK_SIZE);
    const cz1 = Math.floor((z + reach) / CHUNK_SIZE);
    let n = 0;
    for (let cz = cz0; cz <= cz1; cz++) {
      for (let cx = cx0; cx <= cx1; cx++) if (!this.hostHas(cx, cz)) n++;
    }
    return n;
  }

  private nearGuest(cx: number, cz: number): boolean {
    const g = this.guests;
    for (let i = 0; i < this.guestCount; i++) {
      const d = Math.max(Math.abs(cx - g[i * 3]), Math.abs(cz - g[i * 3 + 1]));
      if (d <= g[i * 3 + 2]) return true;
    }
    return false;
  }

  private slotOf(cx: number, cz: number): number {
    if (this.worldEpoch !== this.world.chunkEpoch || this.readerEpoch !== this.reader.epoch) {
      this.kinds.fill(0);
      this.blocks.fill(null);
      this.worldEpoch = this.world.chunkEpoch;
      this.readerEpoch = this.reader.epoch;
    }
    const slot = (cx & SLOT_MASK) | ((cz & SLOT_MASK) << SLOT_BITS);
    if (this.kinds[slot] !== 0 && this.keysX[slot] === cx && this.keysZ[slot] === cz) return slot;
    const chunk = this.world.getChunk(cx, cz);
    this.keysX[slot] = cx;
    this.keysZ[slot] = cz;
    this.kinds[slot] = chunk ? 1 : 2;
    this.blocks[slot] = chunk ? chunk.blocks : null;
    return slot;
  }

  private hostHas(cx: number, cz: number): boolean {
    return this.kinds[this.slotOf(cx, cz)] === 1;
  }

  private blockAt(x: number, y: number, z: number, outside: number): number {
    if (y >= WORLD_HEIGHT) return Block.AIR;
    if (y < 0) return Block.BEDROCK;
    const cx = toChunkCoord(x);
    const cz = toChunkCoord(z);
    const slot = this.slotOf(cx, cz);
    let blocks = this.blocks[slot];
    if (!blocks) {
      // Not the host's: only within a guest's render distance does it count as loaded.
      if (!this.nearGuest(cx, cz)) return outside;
      blocks = this.reader.blocksOf(cx, cz);
      // Generating a chunk may have dropped another from the cache (a new epoch).
      const again = this.slotOf(cx, cz);
      this.blocks[again] = blocks;
    }
    return blocks[blockIndex(toLocalCoord(x), y, toLocalCoord(z))];
  }
}

/** A guest's interest set and the short numbers it holds (1 = in use). */
interface GuestSet {
  sent: Map<number, Sent>;
  used: Uint8Array;
}

function newGuestSet(): GuestSet {
  return { sent: new Map(), used: new Uint8Array(CREATURE_NUMBERS) };
}

/** What a guest was last sent of a creature. */
interface Sent {
  /** The creature's short number for this guest (Phase 9 part D2). */
  n: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  state: number;
  /** The creature's hit count when this was sent (a new hit sends a `hurt` row). */
  hits: number;
}

export class HostCreatures {
  readonly sim: CreatureSim;
  readonly view: HostCreatureWorld;
  /** Recent positions, for guests' hits (Phase 9 part C2). */
  readonly history: PositionHistory;
  /** The host's own hits: the current position decides, as alone. */
  readonly reader: CreatureReader;
  /** Guests' hits: any position of the last `HIT_REWIND_MS` may decide. */
  readonly rewindReader: CreatureReader;
  /** Hits applied per creature id while it lives (a `hurt` row each). */
  private readonly hits = new Map<number, number>();
  /** The host's clock (ms) of the last tick, or null before the first. */
  lastTickMs: number | null = null;
  /** Creature messages sent (tests). */
  messagesSent = 0;
  private lastSendMs = -Infinity;
  private readonly players: PlayerPoint[] = [];
  /** Per guest: its interest set (creature id → what it was last sent) and numbers. */
  private readonly interest = new Map<number, GuestSet>();
  /** Per guest: when it was last sent a `creatures` message. */
  private readonly lastSent = new Map<number, number>();
  /** Send rate and radius: the plan's fallbacks change them (Phase 9A2 AC10.4). */
  sendHz = CREATURE_SEND_HZ;
  radius = CREATURE_GUEST_RADIUS;

  constructor(sim: CreatureSim, world: World, reader: FarReader) {
    this.sim = sim;
    this.view = new HostCreatureWorld(world, reader);
    this.history = new PositionHistory(sim);
    this.reader = simReader(sim);
    this.rewindReader = this.history.reader();
    // Until Phase 9D2 rooms have no hostile creatures: no hostile camp wakes while a room
    // holds the sim (plan 6.12); `release` gives it back.
    sim.setHostile(false);
  }

  /** The room closed: the sim is the host screen's again, its hostile camps may wake. */
  release(): void {
    this.sim.setHostile(true);
  }

  /**
   * A hit the host applied (Phase 9 part C2): each guest that holds the creature gets a
   * `hurt` row (or `dying`) with its next message. Entries of creatures gone are dropped.
   */
  noteHit(id: number): void {
    if (this.hits.size >= this.sim.cap * 2) {
      for (const key of this.hits.keys()) if (!this.sim.get(key)) this.hits.delete(key);
    }
    this.hits.set(id, (this.hits.get(id) ?? 0) + 1);
  }

  /**
   * Ticks the sim up to the host's clock `nowMs` (at most `CREATURE_CATCH_UP_TICKS` after a
   * stall; then it skips ahead). Returns the ticks made.
   */
  advance(nowMs: number, members: readonly CreatureMember[]): number {
    if (this.lastTickMs === null) this.lastTickMs = nowMs - CREATURE_TICK_MS;
    let ticks = 0;
    if (nowMs - this.lastTickMs < CREATURE_TICK_MS) return 0;
    this.setPlayers(members);
    this.view.setGuests(members);
    while (nowMs - this.lastTickMs >= CREATURE_TICK_MS && ticks < CREATURE_CATCH_UP_TICKS) {
      this.sim.tick(this.players, this.view);
      this.history.record();
      this.lastTickMs += CREATURE_TICK_MS;
      ticks++;
    }
    if (nowMs - this.lastTickMs >= CREATURE_TICK_MS) this.lastTickMs = nowMs;
    return ticks;
  }

  /** How far the screen is between the last two ticks (0–1), for drawing on the host. */
  fraction(nowMs: number): number {
    if (this.lastTickMs === null) return 1;
    return Math.max(0, Math.min(1, (nowMs - this.lastTickMs) / CREATURE_TICK_MS));
  }

  private setPlayers(members: readonly CreatureMember[]): void {
    const players = this.players;
    while (players.length < members.length) players.push({ x: 0, y: 0, z: 0 });
    players.length = members.length;
    for (let i = 0; i < members.length; i++) {
      players[i].x = members[i].pose.x;
      players[i].y = members[i].pose.y;
      players[i].z = members[i].pose.z;
    }
  }

  /** Whether a send round is due; then the caller asks `messageFor` for each guest. */
  sendDue(nowMs: number): boolean {
    if (nowMs - this.lastSendMs < 1000 / this.sendHz - 0.5) return false;
    this.lastSendMs = nowMs;
    return true;
  }

  /**
   * The creatures a guest at `pose` sees now (its interest set, which starts here): the
   * entries of `welcome`.
   */
  welcomeFor(id: number, pose: NetPose, nowMs: number): CreatureRow[] {
    // A new welcome (a join, a reconnect) starts a fresh numbering.
    this.interest.set(id, newGuestSet());
    return this.messageFor(id, pose, nowMs)?.c ?? [];
  }

  /**
   * The `creatures` message for a guest: creatures within the radius that changed since
   * the last send, and the numbers that left its interest set; null if there is nothing to
   * say (an empty one at least every `CREATURE_KEEPALIVE_MS` while the set is not empty).
   * A creature new to the set gets the smallest free number and an entry row; numbers freed
   * here are reused only in a later message.
   */
  messageFor(id: number, pose: NetPose, nowMs: number): CreaturesMessage | null {
    let set = this.interest.get(id);
    if (!set) {
      set = newGuestSet();
      this.interest.set(id, set);
    }
    const { sent, used } = set;
    const sim = this.sim;
    const c: CreatureRow[] = [];
    const keep = this.radius + CREATURE_GUEST_SLACK;
    const seen = new Set<number>();
    for (let i = 0; i < sim.count; i++) {
      const k = sim.creatures[i];
      const dx = k.x - pose.x;
      const dz = k.z - pose.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      const before = sent.get(k.id);
      if (d > (before ? keep : this.radius)) continue;
      const x = Math.round(k.x * 100);
      const y = Math.round(k.y * 100);
      const z = Math.round(k.z * 100);
      const yaw = yawToByte(k.yaw);
      const hits = this.hits.get(k.id) ?? 0;
      // A hit since the last send is told once (the tint); a kill as `dying` (the fall).
      const hurt = before !== undefined && hits > before.hits && k.state !== CreatureState.DYING;
      const state = hurt ? CREATURE_ROW_HURT : k.state;
      if (before) {
        seen.add(k.id);
        if (
          before.x === x &&
          before.y === y &&
          before.z === z &&
          before.yaw === yaw &&
          before.state === state
        ) {
          continue;
        }
        before.x = x;
        before.y = y;
        before.z = z;
        before.yaw = yaw;
        before.state = state;
        before.hits = hits;
        c.push([before.n, x, y, z, yaw, state]);
        continue;
      }
      const n = used.indexOf(0);
      // No free number (all in use or freed in this message): it enters with a later one.
      if (n < 0) continue;
      used[n] = 1;
      seen.add(k.id);
      sent.set(k.id, { n, x, y, z, yaw, state, hits });
      c.push([n, k.id, k.species.id, k.tier, x, y, z, yaw, state]);
    }
    const gone: number[] = [];
    for (const [key, entry] of sent) {
      if (seen.has(key)) continue;
      gone.push(entry.n);
      sent.delete(key);
    }
    // Every message confirms the whole interest set (a guest drops what it has not heard
    // of for 2 s): with nothing changed, an empty one goes at least every second.
    const quiet = nowMs - (this.lastSent.get(id) ?? -Infinity) < CREATURE_KEEPALIVE_MS;
    if (c.length === 0 && gone.length === 0 && (quiet || sent.size === 0)) return null;
    // Freed only now: the guest learns of them with this message.
    for (const n of gone) used[n] = 0;
    this.lastSent.set(id, nowMs);
    this.messagesSent++;
    return { t: 'creatures', tick: sim.ticks, c, gone };
  }

  /** The short number a guest holds for a creature, or null (tests). */
  numberOf(guest: number, creature: number): number | null {
    return this.interest.get(guest)?.sent.get(creature)?.n ?? null;
  }

  /** A guest left: its interest set goes. */
  forget(id: number): void {
    this.interest.delete(id);
    this.lastSent.delete(id);
  }

  /** Creature ids a guest holds now (tests). */
  interestOf(id: number): number[] {
    return [...(this.interest.get(id)?.sent.keys() ?? [])].sort((a, b) => a - b);
  }
}
