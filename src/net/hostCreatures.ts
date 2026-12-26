// The creatures of a room on its host (Phase 9 part A2): the one `CreatureSim`, stepped on
// the host's clock with every member's pose, a `CreatureWorld` over the host's chunks and
// `FarReader`, and per guest the `creatures` messages of its interest set.
import {
  AUTHORITY_CACHE_CHUNKS,
  CHUNK_SIZE,
  CREATURE_ABSOLUTE_MS,
  CREATURE_DELTA_MAX,
  CREATURE_CATCH_UP_TICKS,
  CREATURE_FAR_RESERVE,
  CREATURE_GUEST_RADIUS,
  CREATURE_GUEST_SLACK,
  CREATURE_KEEPALIVE_MS,
  CREATURE_SEND_HZ,
  CRAG_LUNGE_HIT_GAP,
  SNARL_STRIKE_REACH,
  STRIKE_GRACE_MS,
  WORLD_HEIGHT,
} from '../game/config';
import {
  CREATURE_ROW_HURT,
  type Creature,
  CreatureState,
  type PlayerPoint,
} from '../creatures/brain';
import type { PlacedDark } from '../enemies/darkPack';
import { boxGap } from '../enemies/hostile';
import { maxHealthOf } from '../guards/stats';
import { SOLO_PLAYER } from '../actions/Session';
import type { Attacker, Damage } from '../health/health';
import type { CreatureReader } from '../hunting/attack';
import { PositionHistory } from '../hunting/history';
import { simReader } from '../hunting/simReader';
import { SpeciesId } from '../creatures/species';
import { CREATURE_TICK_MS, type CreatureSim } from '../creatures/CreatureSim';
import type { CreatureWorld } from '../creatures/creaturePhysics';
import { BLOCK_SOLID, Block } from '../world/blocks';
import { blockIndex, toChunkCoord, toLocalCoord } from '../world/chunk';
import type { World } from '../world/World';
import type { FarReader } from './authority';
import { SideWorld } from './sideWorld';
import {
  CREATURE_NUMBERS,
  CREATURE_POS_UNIT,
  type CreatureRow,
  type CreaturesMessage,
  type NetPose,
  yawToByte,
} from './protocol';

/** Polish 3: the bytes one health field adds to an encoded row (its comma and digits). */
export function healthFieldBytes(health: number): number {
  return 1 + String(health).length;
}

/** A player of the room as the creatures see it. */
export interface CreatureMember {
  id: number;
  pose: NetPose;
  /** A guest's render distance in chunks (from `hello`); null for the host's own player. */
  view: number | null;
  /**
   * Whether hostile creatures may go for this player (Phase 9 part D2): an Adventure room,
   * not dead, and for the host's own player its screen's rule (health shown).
   */
  target: boolean;
}

/** Where the room's creature strikes go: `HostSession.damage` (Phase 9 part D2). */
export interface StrikeTarget {
  damage(id: number, damage: Damage): boolean;
}

/**
 * A slam or a dash on a guest, held for `STRIKE_GRACE_MS` on the host's clock (the
 * defender's grace).
 */
interface HeldStrike {
  creature: number;
  player: number;
  damage: number;
  /** A dash's end (Phase 9 part E2): it misses beyond `CRAG_LUNGE_HIT_GAP`, else the slam's reach. */
  lunge: boolean;
  /**
   * A Murkling's bite (Story 3 H2): it lands on a guest whose latest pose stands in the dark, near
   * or not: as alone, only the light saves.
   */
  bite: boolean;
  /** Story 3 H6: who struck, as it was then. */
  by?: Attacker;
  /** The host's clock of the slam's tick, and when the strike is decided. */
  atMs: number;
  dueMs: number;
  /** A pose of the guest that arrived in the window was out of reach. */
  missed: boolean;
}

/** Counters of the room's strikes (tests). */
export interface RoomStrikeStats {
  /** Strikes passed to the session's damage (the host's own and the guests' that held). */
  dealt: number;
  /** Strikes on guests that a pose in the grace window turned into a miss. */
  dodged: number;
}

/** The host's own player id in its room (`HostSession`). */
export const HOST_PLAYER = 1;

/** Slots of the view's chunk cache (direct-mapped on the low bits of cx, cz). */
const SLOT_BITS = 3;
const SLOTS = 1 << (2 * SLOT_BITS);
const SLOT_MASK = (1 << SLOT_BITS) - 1;

/**
 * What the host's creatures know of the world. A chunk counts as loaded if the host has it
 * or it lies within a guest's render distance; blocks of a chunk the host has not loaded
 * come from `FarReader` (generated on the side, with the recorded edits), or from the lit side
 * world where that holds the chunk (Story 3 H2).
 */
export class HostCreatureWorld implements CreatureWorld {
  readonly wakeBudget = AUTHORITY_CACHE_CHUNKS - CREATURE_FAR_RESERVE;
  private readonly keysX = new Int32Array(SLOTS);
  private readonly keysZ = new Int32Array(SLOTS);
  /** 0 empty, 1 the host's chunk, 2 a copy of the reader's, 3 the side world's chunk. */
  private readonly kinds = new Uint8Array(SLOTS);
  private readonly blocks: (Uint8Array | null)[] = new Array<Uint8Array | null>(SLOTS).fill(null);
  private worldEpoch = -1;
  private readerEpoch = -1;
  private sideEpoch = -1;
  /** Guests' chunks and render distances: cx, cz, view per guest. */
  private readonly guests = new Int32Array(64 * 3);
  private guestCount = 0;

  constructor(
    private readonly world: World,
    private readonly reader: FarReader,
    private readonly side: SideWorld = new SideWorld(world),
  ) {}

  darkView(area: number): CreatureWorld {
    return this.side.viewOf(area);
  }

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
      for (let cx = cx0; cx <= cx1; cx++) if (this.kinds[this.slotOf(cx, cz)] === 2) n++;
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
    if (
      this.worldEpoch !== this.world.chunkEpoch ||
      this.readerEpoch !== this.reader.epoch ||
      this.sideEpoch !== this.side.world.chunkEpoch
    ) {
      this.kinds.fill(0);
      this.blocks.fill(null);
      this.worldEpoch = this.world.chunkEpoch;
      this.readerEpoch = this.reader.epoch;
      this.sideEpoch = this.side.world.chunkEpoch;
    }
    const slot = (cx & SLOT_MASK) | ((cz & SLOT_MASK) << SLOT_BITS);
    if (this.kinds[slot] !== 0 && this.keysX[slot] === cx && this.keysZ[slot] === cz) return slot;
    const own = this.world.getChunk(cx, cz);
    const chunk = own ?? this.side.getChunk(cx, cz);
    this.keysX[slot] = cx;
    this.keysZ[slot] = cz;
    this.kinds[slot] = own ? 1 : chunk ? 3 : 2;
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
  /** When its last entry or absolute row was sent (Phase 9 part E2: delta rows). */
  absMs: number;
  /** Polish 3: the health this guest was last told (an entry without one: the maximum). */
  health: number;
}

export class HostCreatures {
  readonly sim: CreatureSim;
  readonly view: HostCreatureWorld;
  /** Story 3 H2: the lit chunks of dark areas only guests are near. */
  readonly side: SideWorld;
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
  /** Polish 3: bytes the health fields added to rows, as encoded (the traffic tests). */
  healthBytes = 0;
  private lastSendMs = -Infinity;
  private readonly players: PlayerPoint[] = [];
  /** Per guest: its interest set (creature id → what it was last sent) and numbers. */
  private readonly interest = new Map<number, GuestSet>();
  /** Per guest: when it was last sent a `creatures` message. */
  private readonly lastSent = new Map<number, number>();
  /** Strikes on guests waiting for their grace window (Phase 9 part D2). */
  private readonly held: HeldStrike[] = [];
  readonly strikeStats: RoomStrikeStats = { dealt: 0, dodged: 0 };
  /** Who is a guest (pose windows) and who the host's own player, by id, for this tick. */
  private readonly guestIds = new Set<number>();
  private readonly guestPoses: NetPose[] = [];
  /** Each pool creature's state at the last send check (early wind-up rows). */
  private readonly lastStates = new Map<Creature, number>();
  /** Creatures whose wind-up or slam must reach the guests at once. */
  readonly urgent = new Set<number>();
  /** Send rate and radius: the plan's fallbacks change them (Phase 9A2 AC10.4). */
  sendHz = CREATURE_SEND_HZ;
  radius = CREATURE_GUEST_RADIUS;

  constructor(
    sim: CreatureSim,
    world: World,
    reader: FarReader,
    private readonly target: StrikeTarget | null = null,
  ) {
    this.sim = sim;
    this.side = new SideWorld(world);
    this.view = new HostCreatureWorld(world, reader, this.side);
    this.history = new PositionHistory(sim);
    this.reader = simReader(sim);
    this.rewindReader = this.history.reader();
    // Story 3 H1: what the single player hit counts for the host.
    sim.renameStrikers((id) => (id === SOLO_PLAYER ? HOST_PLAYER : null));
  }

  /** Story 3 H2: the dark areas of the room's story. */
  setDarkAreas(areas: readonly PlacedDark[]): void {
    this.side.setAreas(areas);
    this.sim.setDarkAreas(areas);
  }

  /** The room closed: strikes still held are dropped (the screen's sim goes on alone). */
  release(): void {
    this.held.length = 0;
    this.sim.renameStrikers((id) => (id === HOST_PLAYER ? SOLO_PLAYER : null));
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
      this.side.tick(this.lastTickMs + CREATURE_TICK_MS, this.guestPoses);
      this.sim.tick(this.players, this.view);
      this.history.record();
      this.lastTickMs += CREATURE_TICK_MS;
      ticks++;
      this.takeStrikes(this.lastTickMs);
      this.noteStates();
    }
    if (nowMs - this.lastTickMs >= CREATURE_TICK_MS) this.lastTickMs = nowMs;
    this.settle(nowMs);
    return ticks;
  }

  /**
   * The strikes of the tick just made: on the host's own player at once, as alone; on a
   * guest held for `STRIKE_GRACE_MS` (its poses are late by its latency).
   */
  private takeStrikes(atMs: number): void {
    const strikes = this.sim.strikes;
    for (let i = 0; i < strikes.count; i++) {
      const s = strikes.items[i];
      if (this.guestIds.has(s.player)) {
        // A dash's strike leaves its creature dazed in the same tick; a slam's in its rest.
        const c = this.sim.get(s.creature);
        this.held.push({
          creature: s.creature,
          player: s.player,
          damage: s.damage,
          // Asked now: the creature may be gone when the grace is over.
          by: this.sim.attackerOf(s.creature),
          lunge: c?.state === CreatureState.DAZED,
          bite: c?.species.id === SpeciesId.MURKLING,
          atMs,
          dueMs: atMs + STRIKE_GRACE_MS,
          missed: false,
        });
      } else {
        this.deal(s.player, s.damage, this.sim.attackerOf(s.creature));
      }
    }
  }

  /** A strike that holds: the session's damage; a death ends every fight on the player. */
  private deal(player: number, amount: number, by?: Attacker): void {
    const target = this.target;
    if (!target) return;
    this.strikeStats.dealt++;
    if (target.damage(player, { cause: 'creature', amount, by })) this.playerGone(player);
  }

  /**
   * A player of the room died (any cause) or (Story 3 A3) travelled: every fight on it ends, its held
   * strikes go.
   */
  playerGone(player: number): void {
    this.sim.forget(player);
    for (let i = this.held.length - 1; i >= 0; i--) {
      if (this.held[i].player === player) this.held.splice(i, 1);
    }
  }

  /**
   * A guest's pose arrived at `nowMs` (the defender's grace): a held strike on it whose
   * window is still open misses if this pose is out of the slam's reach, or for a dash
   * farther than `CRAG_LUNGE_HIT_GAP` from the dash's end (the creature stands there,
   * dazed), or beyond the creature's strike height.
   */
  notePose(player: number, pose: NetPose, nowMs: number): void {
    for (const h of this.held) {
      if (h.player !== player || h.missed || h.bite || nowMs > h.dueMs) continue;
      const c = this.sim.get(h.creature);
      if (!c) continue;
      const reach = h.lunge ? CRAG_LUNGE_HIT_GAP : SNARL_STRIKE_REACH;
      if (boxGap(c, pose.x, pose.z) > reach || Math.abs(pose.y - c.y) > c.fight.strikeDy) {
        h.missed = true;
      }
    }
  }

  /** Decides the held strikes whose window has closed by `nowMs`. */
  settle(nowMs: number): void {
    const held = this.held;
    // A strike that kills drops the player's other held strikes: look again each time.
    for (;;) {
      let k = -1;
      for (let i = 0; i < held.length; i++) {
        if (nowMs > held[i].dueMs) {
          k = i;
          break;
        }
      }
      if (k < 0) return;
      const h = held[k];
      held.splice(k, 1);
      if (h.missed || (h.bite && !this.inDark(h.player))) this.strikeStats.dodged++;
      else this.deal(h.player, h.damage, h.by);
    }
  }

  /** Whether a guest's latest pose stands in the dark of a dark area. */
  private inDark(player: number): boolean {
    const p = this.players.find((q) => q.id === player);
    return p !== undefined && this.sim.darkAt(p);
  }

  /** Strikes on guests waiting for their window (tests). */
  get heldStrikes(): number {
    return this.held.length;
  }

  /**
   * After a tick: creatures that entered their wind-up, or slammed (wind-up → rest), go to
   * every guest that holds them at once (the early wind-up, Phase 9 part D2); so do those
   * entering a telegraph, a dash or a daze (Phase 9 part E2).
   */
  private noteStates(): void {
    const sim = this.sim;
    const last = this.lastStates;
    if (last.size > sim.cap * 2) last.clear();
    for (let i = 0; i < sim.count; i++) {
      const c = sim.creatures[i];
      const before = last.get(c);
      if (before === c.state) continue;
      last.set(c, c.state);
      // Phase 9 part E2: the lunge's telegraph, dash and daze go at once too.
      if (
        c.state === CreatureState.WINDUP ||
        (c.state === CreatureState.RECOVER && before === CreatureState.WINDUP) ||
        c.state === CreatureState.TELEGRAPH ||
        c.state === CreatureState.LUNGE ||
        c.state === CreatureState.DAZED
      ) {
        this.urgent.add(c.id);
      }
    }
  }

  /** How far the screen is between the last two ticks (0–1), for drawing on the host. */
  fraction(nowMs: number): number {
    if (this.lastTickMs === null) return 1;
    return Math.max(0, Math.min(1, (nowMs - this.lastTickMs) / CREATURE_TICK_MS));
  }

  private setPlayers(members: readonly CreatureMember[]): void {
    const players = this.players;
    while (players.length < members.length)
      players.push({ x: 0, y: 0, z: 0, id: 0, target: false });
    players.length = members.length;
    this.guestIds.clear();
    this.guestPoses.length = 0;
    for (let i = 0; i < members.length; i++) {
      const m = members[i];
      const p = players[i];
      p.x = m.pose.x;
      p.y = m.pose.y;
      p.z = m.pose.z;
      p.id = m.id;
      p.target = m.target;
      if (m.view === null) continue;
      this.guestIds.add(m.id);
      this.guestPoses.push(m.pose);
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
  messageFor(
    id: number,
    pose: NetPose,
    nowMs: number,
    only: ReadonlySet<number> | null = null,
  ): CreaturesMessage | null {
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
      // An urgent round (a wind-up, a slam): only those creatures, and only if held.
      if (only && (!only.has(k.id) || !sent.has(k.id))) continue;
      const dx = k.x - pose.x;
      const dz = k.z - pose.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      const before = sent.get(k.id);
      if (d > (before ? keep : this.radius)) continue;
      const x = Math.round(k.x * CREATURE_POS_UNIT);
      const y = Math.round(k.y * CREATURE_POS_UNIT);
      const z = Math.round(k.z * CREATURE_POS_UNIT);
      const yaw = yawToByte(k.yaw);
      const hits = this.hits.get(k.id) ?? 0;
      const health = k.health;
      // A hit since the last send is told once (the tint); a kill as `dying` (the fall).
      const hurt = before !== undefined && hits > before.hits && k.state !== CreatureState.DYING;
      const state = hurt ? CREATURE_ROW_HURT : k.state;
      if (before) {
        seen.add(k.id);
        // An absolute row at least every `CREATURE_ABSOLUTE_MS`, also for a creature that
        // stands still: a guest that missed a delta is back in step (Phase 9 part E2).
        const absolute = nowMs - before.absMs >= CREATURE_ABSOLUTE_MS;
        // Polish 3: a change of health (a hit by anyone, a give-up's heal) makes a row due.
        const healthChanged = before.health !== health;
        if (
          !absolute &&
          !healthChanged &&
          before.x === x &&
          before.y === y &&
          before.z === z &&
          before.yaw === yaw &&
          before.state === state
        ) {
          continue;
        }
        const dx = x - before.x;
        const dy = y - before.y;
        const dz = z - before.z;
        const turned = before.yaw !== yaw;
        const changed = before.state !== state;
        before.x = x;
        before.y = y;
        before.z = z;
        before.yaw = yaw;
        before.state = state;
        before.hits = hits;
        before.health = health;
        if (healthChanged) this.healthBytes += healthFieldBytes(health);
        if (
          absolute ||
          Math.abs(dx) > CREATURE_DELTA_MAX ||
          Math.abs(dy) > CREATURE_DELTA_MAX ||
          Math.abs(dz) > CREATURE_DELTA_MAX
        ) {
          before.absMs = nowMs;
          if (healthChanged) c.push([before.n + CREATURE_NUMBERS, x, y, z, yaw, state, health]);
          else c.push([before.n + CREATURE_NUMBERS, x, y, z, yaw, state]);
        } else if (healthChanged) {
          c.push([before.n, dx, dy, dz, yaw, state, health]);
        } else if (changed) {
          c.push([before.n, dx, dy, dz, yaw, state]);
        } else if (turned) {
          // Yaw and state only when they changed (the plan's traffic fallback, Phase 9E2).
          c.push([before.n, dx, dy, dz, yaw]);
        } else {
          c.push([before.n, dx, dy, dz]);
        }
        continue;
      }
      const n = used.indexOf(0);
      // No free number (all in use or freed in this message): it enters with a later one.
      if (n < 0) continue;
      used[n] = 1;
      seen.add(k.id);
      sent.set(k.id, { n, x, y, z, yaw, state, hits, absMs: nowMs, health });
      // Polish 3: a wounded creature enters with its health; else the guest takes its maximum.
      if (health < maxHealthOf(k.species.id, k.tier)) {
        this.healthBytes += healthFieldBytes(health);
        c.push([n, k.id, k.species.id, k.tier, x, y, z, yaw, state, health]);
      } else {
        c.push([n, k.id, k.species.id, k.tier, x, y, z, yaw, state]);
      }
    }
    const gone: number[] = [];
    if (only) {
      if (c.length === 0) return null;
      this.messagesSent++;
      return { t: 'creatures', tick: sim.ticks, c };
    }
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
    return gone.length > 0
      ? { t: 'creatures', tick: sim.ticks, c, gone }
      : { t: 'creatures', tick: sim.ticks, c };
  }

  /** The short number a guest holds for a creature, or null (tests). */
  numberOf(guest: number, creature: number): number | null {
    return this.interest.get(guest)?.sent.get(creature)?.n ?? null;
  }

  /** A guest left: its interest set goes. */
  forget(id: number): void {
    this.interest.delete(id);
    this.lastSent.delete(id);
    this.sim.renameStrikers((striker) => (striker === id ? null : striker));
  }

  /** Creature ids a guest holds now (tests). */
  interestOf(id: number): number[] {
    return [...(this.interest.get(id)?.sent.keys() ?? [])].sort((a, b) => a - b);
  }
}
