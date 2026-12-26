// The host of a room: its players with their records and poses, every action validated
// with `applyAction` against the acting player, the relay of blocks and poses, and the
// time of day. Pure: a later Node host can run it with any `Connection`.
import { type Action, type HurtAction, decodeAction, movesWithinBag } from '../actions/actions';
import { type BlockChange, applyAction, heldItem, takeDrops } from '../actions/apply';
import {
  EMPTY_PROGRESS,
  type ProgressOutcome,
  type WorldProgress,
  stepProgress,
} from '../progress/progress';
import { type ProgressEvent, eventsOf } from '../progress/events';
import { type GameMode, type PlayerRecord, createPlayerRecord } from '../actions/playerRecord';
import {
  LOCAL_PLAYER_ID,
  type Session,
  type SessionListener,
  type StoryPose,
} from '../actions/Session';
import { storyStartRecord } from '../actions/storyStart';
import { sweepKeepsakes } from '../actions/keepsakes';
import {
  type FedCell,
  type Night,
  type SessionStory,
  type StoryPlayer,
  type StoryRead,
  StoryRunner,
} from '../actions/storyRunner';
import { PROGRESS_TABLES, type ProgressTables } from '../progress/tables';
import type { CellEdit } from '../story/areas';
import { StoryBlocks, blockAtCells, storyCell } from '../story/blockLookup';
import { sortedFlags } from '../story/flags';
import { layoutOf } from '../story/baseLayout';
import { hostileRulesOf } from '../story/rules';
import { type Story, storyById } from '../story/story';
import { darkAreasOf } from '../story/dark';
import type { LockUse } from '../story/locks';
import { type TellCode, tellsOfResult } from '../story/tells';
import { type StoryState, type StoryStep, flagChanges } from '../story/triggers';
import type { StoryRef } from '../save/saveFormat';
import {
  ACTION_RATE_LIMIT,
  ACTION_RATE_WINDOW_MS,
  DEATH_OVERLAY_MS,
  DROWN_INTERVAL_MS,
  DUPLICATE_STALE_MS,
  HEARTBEAT_TIMEOUT_MS,
  JOIN_TIMEOUT_MS,
  MAX_PROTOCOL_ERRORS,
  NET_DROWN_SLACK_MS,
  NET_FALL_MARGIN,
  NET_FALL_WINDOW_MS,
  NET_MAX_PLAYERS,
  NET_QUEUE_HIGH_WATER,
  POSE_SEND_HZ,
  START_POSE_RADIUS,
  STORY_SAID_MAX,
  TELL_CODES_MAX,
  ROAD_SHELTER_MS,
} from '../game/config';
import { BLOCK_SOLID, Block } from '../world/blocks';
import { REST_MORNING_TIME, SLEEP_DARK_STEPS, STORY_LIGHT_LOOK_MS } from '../game/config';
import { type RestSpot, isNight, isRefusal, movedAway } from '../health/rest';
import { isTargeted } from '../hunting/simReader';
import { type Stand, campfireStand } from '../health/respawn';
import { withoutBinding } from '../actions/respawnBinding';
import { type BlockState, type StateChange, emptyChest } from '../world/blockState';
import { timeAfter, wrapTime } from '../world/dayNight';
import { isEditedCell } from '../world/leafDecay';
import { breakTimeMs } from '../items/hardness';
import { lookForKey } from '../player/looks';
import type { MoveMode } from '../player/player';
import { type GuestEntry, limitGuests } from '../save/saveFormat';
import type { World } from '../world/World';
import { optionsOf } from '../world/generation/worldOptions';
import { FarReader } from './authority';
import type { CreatureSim } from '../creatures/CreatureSim';
import { HostCreatures } from './hostCreatures';
import { BreakClock, breakDueMs } from './breakTiming';
import { RemoteRoster } from './interpolation';
import {
  type Attacker,
  type Damage,
  type DamageCause,
  applyDamage,
  regenerate,
} from '../health/health';
import { noteHealth } from '../health/deathCost';
import { filledAtLevelUp, maxHealthOf } from '../health/maxHealth';
import { FRESH_VITALS, type Vitals } from '../health/vitals';
import { PeakWindow } from '../health/peakWindow';
import {
  type GuestMessage,
  type HostMessage,
  type LeftReason,
  type NetPose,
  type PlayerInfo,
  type RelayedPose,
  type TaskDoneBy,
  decodeGuestMessage,
  encodeMessage,
  compactPose,
  validPose,
} from './protocol';
import { normalizePlayerName, uniqueName } from './roomCode';
import { splitSnapshot } from './snapshot';
import type { Connection } from './transport';
import type { HelpText } from '../text/text';

const NO_EVENTS: readonly ProgressEvent[] = Object.freeze([]);
/** The author of blocks no player set (`blocks.by`): the ids of players start at 1. */
const NOBODY = 0;
const NO_FLAGS: ReadonlySet<string> = new Set<string>();

/**
 * One settle of the room's story (Story rooms a, decision 8): what it changed, collected
 * until it is reported once (the host's screen, one `flags` per guest, the book, records).
 */
interface StoryBatch {
  /** The player whose action, read or pose caused it (the host for its own steps). */
  actor: Member;
  before: ReadonlySet<string>;
  fired: string[];
  said: HelpText[];
  saidIds: string[];
  outcomes: ProgressOutcome[];
  book: WorldProgress;
  changed: Set<Member>;
}

/** Something that happened to the other players, for notices and the player list. */
export type PeerEvent =
  | { kind: 'joined'; id: number; name: string; slot: number }
  | { kind: 'left'; id: number; name: string; reason: LeftReason }
  | { kind: 'profile'; id: number; name: string; look: number }
  /** A player of the room died (Phase 9 part B2); `cause` may be a newer build's. */
  | { kind: 'died'; id: number; name: string; cause: string }
  /**
   * Camp 1b: the set of resting players changed (`resting`: ids, everyone counted in `total`),
   * or a rest skipped the night (`skipped`: the set is then empty, `time` the new time of day).
   */
  | { kind: 'rest'; resting: number[]; total: number; skipped: boolean; time?: number };

/** The flags of a player's pose: flying, and holding break on a block. */
export interface PoseFlags {
  fly: boolean;
  busy: boolean;
  /** Polish 4a: the level of the light in hand (0 = none); absent: unchanged. */
  held?: number;
}

export interface HostListener extends SessionListener {
  onPeer(event: PeerEvent): void;
}

export interface HostOptions {
  build: string;
  world: World;
  mode: GameMode;
  worldName: string;
  /** Terrain checksum of the world's seed and generator (computed by the caller). */
  checksum: number;
  hostName: string;
  hostKey: string;
  hostRecord: PlayerRecord;
  /** The host's own player, read whenever its pose matters. */
  hostPose: () => NetPose;
  /** The look of the host's figure (1–8); from the key if not given. */
  hostLook?: number;
  /** Whether the host's player flies and holds break; read like its pose. */
  hostFlags?: () => PoseFlags;
  time: number;
  frozen: boolean;
  /**
   * Milliseconds of a steady clock (wall-clock time in the browser). It is the action
   * clock of every player while the room is open, the host's own too.
   */
  clock: () => number;
  /**
   * False under a stepped clock (test mode): the heartbeat and stranger timeouts are not
   * checked, since a clock that stands still says nothing about a silent guest. Default true.
   */
  timeouts?: boolean;
  /**
   * The clock the host's own screen measures break progress on (its simulation time);
   * `clock` if not given. Records the host's player sees carry its times (`BreakClock`).
   */
  localClock?: () => number;
  /**
   * Milliseconds since 1970, for the `lastSeenMs` of saved guests; `clock` if not given
   * (only the order of the times matters).
   */
  wallClock?: () => number;
  /** The guests the world remembers: a returning guest gets its items and place back. */
  guests?: readonly GuestEntry[];
  /**
   * The host's own vitals when the room opens, on `clock` (Phase 9 part B2); fresh if not
   * given. From then on the room keeps them; `hostVitals` gives them back.
   */
  hostVitals?: Vitals;
  /**
   * The world's task book when the room opens; empty if not given. From then on the host
   * owns it (Phase 8 part A2) and reports every change through `onProgress`.
   */
  progress?: WorldProgress;
  /**
   * The creatures of the world (Phase 9 part A2): the host's screen's sim, which the room
   * steps on `clock` from now on for everyone; none if left out.
   */
  creatures?: CreatureSim | null;
  /**
   * Story rooms a: the world's story (story worlds only): the session's story config and the
   * whole story state when the room opens (decision 12; `loadedState` of the config's flags
   * if left out). From then on the host runs the story for every player.
   */
  story?: { config: SessionStory; state?: StoryState } | null;
  /**
   * The book's tables (decision 13: a story world's own); the story's, else the adventure's,
   * if left out.
   */
  tables?: ProgressTables;
  /**
   * Whether hostile creatures may go for the host's own player beyond the room's rules
   * (Phase 9 part D2): its screen shows health and no death overlay. Left out: true.
   */
  hostTarget?: () => boolean;
  listener: HostListener;
}

/** One player of the room; the host's own player has no connection. */
interface Member {
  id: number;
  name: string;
  slot: number;
  look: number;
  key: string;
  conn: Connection | null;
  record: PlayerRecord;
  pose: NetPose;
  /** Flying and holding break, relayed with the pose. */
  fly: boolean;
  busy: boolean;
  /** Polish 4a: the level of the light it holds in hand (0 = none), relayed with the pose. */
  lamp: number;
  /** Raised with every change of `lamp`; the versions of it each member was sent. */
  lampVersion: number;
  sentLamp: Map<number, number>;
  moveMode: MoveMode;
  /** Raised with every new pose; the version of the last teleport. */
  poseVersion: number;
  tpVersion: number;
  /** Pose versions of the other players this member was sent. */
  sent: Map<number, number>;
  /** Messages not handed to the channel yet: they keep their order behind the snapshot. */
  queue: string[];
  lastHeardMs: number;
  /** The round trip the guest last reported in its ping (the debug overlay). */
  rttMs: number | null;
  errors: number;
  /** Actions of the current second (the rate limit) and when that second began. */
  rateCount: number;
  rateStartMs: number;
  /**
   * A `break` that arrived a little early, held until `dueMs`, with the member's later
   * actions behind it (they keep their order).
   */
  held: { dueMs: number; queue: { action: Action; seq: number }[] } | null;
  /** The chest this player has open (Phase 8 part B3a), or null. */
  open: Cell | null;
  /** A guest's render distance in chunks (`hello`); null for the host's own player. */
  view: number | null;
  /** Health state that is not saved (Phase 9 part B2): fresh on every join. */
  vitals: Vitals;
  /** The highest feet of its poses lately: a reported fall is capped by it. */
  peaks: PeakWindow;
  /** When its last drowning tick was accepted (guests send at most one per interval). */
  lastDrownMs: number;
  /** Hostile creatures may go for it (Phase 9 part D2; set before each creature step). */
  target: boolean;
  /** Until when it lies dead (the overlay of its screen): no target meanwhile. */
  deadUntilMs: number;
  /** Story 3 A2: it died and has not woken anywhere yet (its waking is a teleport). */
  dead: boolean;
  /**
   * Story 3 A3: a guest that travelled and whose screen has not answered from the new place yet: what
   * it still sends from the old one is not where it is.
   */
  arriving: boolean;
  /** Story 3 A4: until then nothing goes for it while it is `arriving`: its screen is still dark. */
  shelteredUntilMs: number;
}

/** A block's cell. */
interface Cell {
  x: number;
  y: number;
  z: number;
}

function sameCell(a: Cell | null, b: Cell | null): boolean {
  return a !== null && b !== null && a.x === b.x && a.y === b.y && a.z === b.z;
}

/**
 * The slots of a chest message: those that differ between two states, as triples (slot,
 * item, count; count 0 empties).
 */
export function changedSlots(before: BlockState, after: BlockState): number[] {
  const out: number[] = [];
  after.slots.forEach((stack, slot) => {
    const old = before.slots[slot] ?? null;
    if (old?.item === stack?.item && old?.count === stack?.count) return;
    out.push(slot, stack?.item ?? 0, stack?.count ?? 0);
  });
  return out;
}

/** A connection that has not said `hello` (yet): a room-list query or a joining guest. */
interface Stranger {
  sinceMs: number;
  errors: number;
}

/** The pose of a player that stands in a free cell on solid ground near `near`, or `near`. */
export function startPoseNear(
  reader: { getBlock(x: number, y: number, z: number): number },
  near: NetPose,
): NetPose {
  const bx = Math.floor(near.x);
  const by = Math.floor(near.y);
  const bz = Math.floor(near.z);
  const free = (x: number, y: number, z: number): boolean => reader.getBlock(x, y, z) === Block.AIR;
  for (let r = 1; r <= START_POSE_RADIUS; r++) {
    for (const dy of [0, -1, 1, -2, 2]) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const x = bx + dx;
          const y = by + dy;
          const z = bz + dz;
          if (!free(x, y, z) || !free(x, y + 1, z)) continue;
          if (BLOCK_SOLID[reader.getBlock(x, y - 1, z)] !== 1) continue;
          return { x: x + 0.5, y, z: z + 0.5, yaw: near.yaw, pitch: 0 };
        }
      }
    }
  }
  return { ...near };
}

/** The cell of a standing place, as a guest's result names it. */
function standCell({ x, y, z }: Stand): [number, number, number] {
  return [Math.floor(x), y, Math.floor(z)];
}

/** A saved pose as a pose of the protocol. */
function wrapPose(p: { x: number; y: number; z: number; yaw: number; pitch: number }): NetPose {
  return { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch };
}

function samePose(a: NetPose, b: NetPose): boolean {
  return a.x === b.x && a.y === b.y && a.z === b.z && a.yaw === b.yaw && a.pitch === b.pitch;
}

export class HostSession {
  readonly roster = new RemoteRoster();
  readonly reader: FarReader;
  /** Polish 3: bytes of the `hit` fields of guests' results, as encoded (traffic tests). */
  readoutBytes = 0;
  private readonly o: HostOptions;
  private readonly members = new Map<number, Member>();
  private readonly byConn = new Map<Connection, Member>();
  private readonly strangers = new Map<Connection, Stranger>();
  /**
   * Guests who are not in the room, by player key: those the world remembers and those
   * who left. A returning guest gets its record and place back.
   */
  private readonly departed = new Map<string, GuestEntry>();
  private readonly self: Member;
  private nextId = 2;
  private lastRelayMs = -Infinity;
  private baseTime: number;
  private baseMs: number;
  private frozenTime: boolean;
  private closed = false;
  /** Camp 1b: the players resting at a campfire, with the feet they rested at. */
  private readonly resting = new Map<number, RestSpot>();
  /** The set of resting ids last announced (sorted). */
  private restAnnounced: number[] = [];
  /** The world's task book, shared by everyone in the room (Adventure). */
  private book: WorldProgress;
  /** The host's own door into the room: the `Session` that `Game` hands actions to. */
  readonly local: HostLocalSession;
  /** The room's creatures (Phase 9 part A2), or null without a sim. */
  readonly creatures: HostCreatures | null;
  /** Everyone in the room as the creatures see them (kept with `members`). */
  private readonly memberList: Member[] = [];
  /** The book's tables (a story world's own, decision 13). */
  private readonly tables: ProgressTables;
  /** The room's story (Story rooms a); null outside story worlds. */
  private readonly story: StoryRunner | null = null;
  /** Story rooms a: `blockAt` anywhere for the story (6.3); null outside story worlds. */
  readonly storyBlocks: StoryBlocks | null = null;

  constructor(options: HostOptions) {
    this.o = options;
    this.reader = new FarReader(options.world);
    const now = options.clock();
    this.baseTime = options.time;
    this.baseMs = now;
    this.frozenTime = options.frozen;
    this.book = options.progress ?? EMPTY_PROGRESS;
    this.tables = options.tables ?? options.story?.config.tables ?? PROGRESS_TABLES;
    if (options.story) {
      const { config, state } = options.story;
      const layout = config.layout ?? null;
      const cells = layout
        ? blockAtCells({ triggers: config.triggers, signs: config.signs?.list }, layout)
        : [];
      this.storyBlocks = new StoryBlocks(options.world, layout, cells);
      const env = {
        mode: () => this.o.mode,
        progress: () => this.book,
        // As alone: no chunk is generated for a door or a plate far from the host.
        cell: (x: number, y: number, z: number) => storyCell(options.world, layout, x, y, z),
        placed: (x: number, y: number, z: number) => isEditedCell(options.world.edits, x, y, z),
        edits: () => options.world.edits,
        states: () => options.world.states,
        // Story 3 A2: far from the host a dark area is lit in the side world.
        lights: [
          options.world,
          { getLight: (x: number, y: number, z: number) => this.sideLight(x, y, z) },
        ],
        land: () => this.reader,
      };
      this.story = new StoryRunner(state ? { ...config, state } : config, env, this.storyBlocks);
    }
    this.self = {
      id: 1,
      name: normalizePlayerName(options.hostName, parseInt(options.hostKey.slice(0, 4), 16) || 0),
      slot: 0,
      look: options.hostLook ?? lookForKey(options.hostKey),
      key: options.hostKey,
      conn: null,
      // A break measured on the single-player clock means nothing on the room's clock.
      record: { ...options.hostRecord, breaking: null },
      pose: options.hostPose(),
      fly: false,
      busy: false,
      lamp: 0,
      lampVersion: 0,
      sentLamp: new Map(),
      moveMode: 'walk',
      poseVersion: 1,
      tpVersion: 1,
      sent: new Map(),
      queue: [],
      lastHeardMs: now,
      rttMs: null,
      errors: 0,
      rateCount: 0,
      rateStartMs: now,
      held: null,
      open: null,
      view: null,
      vitals: options.hostVitals ?? FRESH_VITALS,
      peaks: new PeakWindow(NET_FALL_WINDOW_MS),
      lastDrownMs: -Infinity,
      target: false,
      deadUntilMs: -Infinity,
      dead: false,
      arriving: false,
      shelteredUntilMs: 0,
    };
    this.members.set(1, this.self);
    this.creatures = options.creatures
      ? new HostCreatures(options.creatures, options.world, this.reader, this)
      : null;
    this.memberList.push(this.self);
    this.local = new HostLocalSession(this);
    for (const guest of options.guests ?? []) {
      const swept = this.swept(guest);
      // The host's own key is the host, never one of its guests.
      if (guest.key !== options.hostKey) this.departed.set(guest.key, swept);
    }
    // The room's sim holds the camps of the state it opens with (the shell may have none yet).
    this.syncStoryCamps();
  }

  get mode(): GameMode {
    return this.o.mode;
  }

  get selfId(): number {
    return this.self.id;
  }

  get hostRecord(): PlayerRecord {
    return this.self.record;
  }

  /** The host's own vitals on `clock` (handed back to its local session on close). */
  get hostVitals(): Vitals {
    return this.self.vitals;
  }

  /** A player's vitals (tests); null for an id that is not in the room. */
  vitalsOf(id: number): Vitals | null {
    return this.members.get(id)?.vitals ?? null;
  }

  get playerCount(): number {
    return this.members.size;
  }

  get frozen(): boolean {
    return this.frozenTime;
  }

  /** The world's task book as last changed. */
  get progress(): WorldProgress {
    return this.book;
  }

  /** The world's flags (Story rooms a); empty outside story worlds. */
  get flags(): ReadonlySet<string> {
    return this.story?.flags ?? NO_FLAGS;
  }

  /** The room's whole story state (decision 12); null outside story worlds. */
  get storyState(): StoryState | null {
    return this.story?.state ?? null;
  }

  /** Everyone in the room, the host first. */
  players(): (PlayerInfo & PoseFlags)[] {
    this.refreshHostPose();
    return [...this.members.values()].map((m) => ({
      id: m.id,
      name: m.name,
      slot: m.slot,
      look: m.look,
      host: m === this.self,
      pose: { ...m.pose },
      fly: m.fly,
      busy: m.busy,
      held: m.lamp,
    }));
  }

  /** The guests' round trips as they last reported them, by player id (debug overlay). */
  roundTrips(): { id: number; name: string; rttMs: number | null }[] {
    return [...this.members.values()]
      .filter((m) => m !== this.self)
      .map((m) => ({ id: m.id, name: m.name, rttMs: m.rttMs }));
  }

  /**
   * The host's own name or look changed: every guest learns it (`profile`). The name gets
   * a suffix if a guest has it.
   */
  setHostProfile(name: string, look: number): void {
    if (this.closed) return;
    this.applyProfile(this.self, name, look);
  }

  private applyProfile(member: Member, wanted: string, look: number): void {
    const taken = [...this.members.values()].filter((m) => m !== member).map((m) => m.name);
    const digits = parseInt(member.key.slice(0, 4), 16) || 0;
    const name = uniqueName(normalizePlayerName(wanted, digits), taken);
    member.name = name;
    member.look = look;
    if (member !== this.self) this.roster.setProfile(member.id, name, look);
    // Also to the sender: it learns the name the room uses.
    for (const other of this.members.values()) {
      if (other.conn) this.send(other, { t: 'profile', id: member.id, name, look });
    }
    this.o.listener.onPeer({ kind: 'profile', id: member.id, name, look });
  }

  /**
   * The guests the world keeps: everyone who is in the room now or was before, newest first, at most `GUESTS_MAX`. Records carry no break in progress.
   */
  guestEntries(): GuestEntry[] {
    const now = this.wallNow();
    const present = [...this.members.values()]
      .filter((m) => m !== this.self)
      .map((m) => this.entryOf(m, now));
    return limitGuests([...this.departed.values(), ...present]);
  }

  private entryOf(member: Member, lastSeenMs: number): GuestEntry {
    const p = member.pose;
    return {
      key: member.key,
      name: member.name,
      record: { ...member.record, breaking: null },
      pose: { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch },
      moveMode: member.moveMode,
      lastSeenMs,
    };
  }

  /**
   * Story 3 H1: the entry of a guest who is not in the room, without the story's keepsakes:
   * they go back into their chests, before anything is saved.
   */
  private swept(entry: GuestEntry): GuestEntry {
    const places = this.o.story?.config.keepsakes;
    if (!places) return entry;
    const layout = this.o.story?.config.layout ?? null;
    const { world } = this.o;
    const sweep = sweepKeepsakes(places, entry.record, this.self.record, (x, y, z) =>
      world.stateFor(storyCell(world, layout, x, y, z) ?? Block.AIR, x, y, z),
    );
    if (!sweep) return entry;
    this.applyStates(sweep.states);
    if (sweep.host !== this.self.record) this.replaceHostRecord(sweep.host);
    return { ...entry, record: sweep.record };
  }

  private wallNow(): number {
    return (this.o.wallClock ?? this.o.clock)();
  }

  // --- time of day ---------------------------------------------------------------------

  /** The room's time of day: it advances with the clock, frames or not. */
  timeOfDay(nowMs: number = this.o.clock()): number {
    if (this.frozenTime) return this.baseTime;
    return timeAfter(this.baseTime, (nowMs - this.baseMs) / 1000);
  }

  setTime(time: number, nowMs: number = this.o.clock()): void {
    this.baseTime = wrapTime(time);
    this.baseMs = nowMs;
  }

  // --- connections ---------------------------------------------------------------------

  /** A connection another peer opened to the room. */
  accept(conn: Connection): void {
    if (this.closed) {
      conn.close();
      return;
    }
    this.strangers.set(conn, { sinceMs: this.o.clock(), errors: 0 });
    conn.onMessage = (text) => this.receive(conn, text);
    conn.onClose = () => {
      this.strangers.delete(conn);
      const member = this.byConn.get(conn);
      if (member) this.remove(member, 'lost');
    };
  }

  private get timeoutsOn(): boolean {
    return this.o.timeouts !== false;
  }

  /**
   * Work of a frame or a timer: relays changed poses, hands queued messages to the
   * channels, drops silent guests. Late or missing calls only delay these.
   */
  update(nowMs: number = this.o.clock()): void {
    this.releaseHeld(nowMs);
    this.relay(nowMs);
    this.stepCreatures(nowMs);
    this.regenerateAll(nowMs);
    this.checkRests(nowMs);
    // Story 3 H5: a lever springs back also while the host's screen steps nothing.
    // Story 3 A2: light changes without anybody's action: the side world lights, night falls.
    const look = this.story?.readsLight === true && nowMs - this.lightLookMs >= STORY_LIGHT_LOOK_MS;
    if (look) this.lightLookMs = nowMs;
    if (look || this.story?.leverDue(nowMs)) this.settleStory(this.self);
    for (const member of this.members.values()) {
      if (member.conn) this.flush(member);
    }
    for (const member of [...this.members.values()]) {
      if (this.timeoutsOn && member.conn && nowMs - member.lastHeardMs > HEARTBEAT_TIMEOUT_MS) {
        member.conn.close();
        this.remove(member, 'lost');
      }
    }
    // Room-list queries and refused guests close themselves; anything left is closed here.
    for (const [conn, stranger] of [...this.strangers]) {
      if (this.timeoutsOn && nowMs - stranger.sinceMs > JOIN_TIMEOUT_MS) {
        this.strangers.delete(conn);
        conn.close();
      }
    }
  }

  /** The host's player jumped (a teleport): the others snap to the new pose. */
  noteHostTeleport(): void {
    this.refreshHostPose();
    this.self.poseVersion++;
    this.self.tpVersion = this.self.poseVersion;
    this.self.dead = false;
  }

  /**
   * Blocks the host's page set past the action layer (the test API): every guest gets
   * them like a host edit.
   */
  broadcastBlocks(changes: readonly BlockChange[]): void {
    for (const c of changes) this.noteEdit(c);
    this.story?.noteEdits(changes);
    this.sendBlocks(changes);
  }

  /**
   * Closes the room: every guest gets `bye`. The caller closes the connections a moment
   * later (the signaling), so that the goodbye can still leave. Returns the room's story
   * state (decision 12: the next local session goes on from it), null outside story worlds.
   */
  close(): StoryState | null {
    if (this.closed) return this.storyState;
    this.closed = true;
    this.creatures?.release();
    const now = this.wallNow();
    for (const member of this.members.values()) {
      if (member.conn) {
        this.send(member, { t: 'bye' });
        this.byConn.delete(member.conn);
      }
    }
    for (const member of [...this.members.values()]) {
      if (member === this.self) continue;
      this.departed.set(member.key, this.swept(this.entryOf(member, now)));
      this.members.delete(member.id);
      this.dropFromList(member);
    }
    this.roster.clear();
    return this.storyState;
  }

  get isClosed(): boolean {
    return this.closed;
  }

  // --- incoming --------------------------------------------------------------------------

  private receive(conn: Connection, text: string): void {
    if (this.closed) return;
    const now = this.o.clock();
    const decoded = decodeGuestMessage(text);
    const member = this.byConn.get(conn);
    if (!decoded.ok) {
      const holder = member ?? this.strangers.get(conn);
      if (!holder) return;
      holder.errors++;
      if (holder.errors >= MAX_PROTOCOL_ERRORS) {
        conn.close();
        this.strangers.delete(conn);
        if (member) this.remove(member, 'lost');
      }
      return;
    }
    const message = decoded.message;
    if (!member) {
      this.receiveStranger(conn, message, now);
      return;
    }
    member.lastHeardMs = now;
    // A host without frames relays and decides held breaks from its message handlers.
    this.releaseHeld(now);
    this.relay(now);
    this.stepCreatures(now);
    switch (message.t) {
      case 'action':
        if (this.overRate(member, now)) {
          this.send(member, { t: 'result', seq: message.seq, ok: false, reason: 'rate' });
        } else {
          this.act(member, message.action, message.seq);
        }
        break;
      case 'pose':
        if (this.o.mode === 'creative') member.moveMode = message.fly ? 'fly' : 'walk';
        this.receivePose(member, message, message.tp, message, now);
        break;
      case 'profile':
        // A change of name or look counts like an action; beyond the limit it is dropped.
        if (!this.overRate(member, now)) this.applyProfile(member, message.name, message.look);
        break;
      case 'ping':
        if (message.rtt !== undefined) member.rttMs = message.rtt;
        this.send(member, {
          t: 'pong',
          ts: message.ts,
          time: this.timeOfDay(now),
          frozen: this.frozenTime,
        });
        break;
      case 'bye':
        // Removed before closing: the close would report the guest as lost.
        this.remove(member, 'leave');
        conn.close();
        break;
      default:
        // `info` and `hello` belong before joining.
        member.errors++;
        if (member.errors >= MAX_PROTOCOL_ERRORS) {
          conn.close();
          this.remove(member, 'lost');
        }
    }
  }

  private receiveStranger(conn: Connection, message: GuestMessage, now: number): void {
    const stranger = this.strangers.get(conn);
    if (!stranger) return;
    if (message.t === 'info') {
      // The asking guest closes the connection when it has the answer.
      this.sendNow(conn, {
        t: 'info',
        hostName: this.self.name,
        worldName: this.o.worldName,
        mode: this.o.mode,
        players: this.members.size,
        max: NET_MAX_PLAYERS,
      });
      return;
    }
    if (message.t !== 'hello') {
      stranger.errors++;
      if (stranger.errors >= MAX_PROTOCOL_ERRORS) {
        this.strangers.delete(conn);
        conn.close();
      }
      return;
    }
    if (message.build !== this.o.build) {
      this.sendNow(conn, { t: 'reject', reason: 'build' });
      return;
    }
    for (const other of this.members.values()) {
      if (other.key !== message.key) continue;
      // A guest whose old connection went silent comes back (its reconnect may be quicker
      // than the heartbeat); a live second tab of the same device is refused. The same peer
      // on a new channel is that guest itself (Fix Join 1: its first channel closed on its
      // side only); a second tab has a peer id of its own.
      const samePeer = other.conn !== null && other.conn.remoteId === conn.remoteId;
      if (other === this.self || (!samePeer && now - other.lastHeardMs < DUPLICATE_STALE_MS)) {
        this.sendNow(conn, { t: 'reject', reason: 'duplicate' });
        return;
      }
      other.conn?.close();
      this.remove(other, 'lost');
    }
    if (this.members.size >= NET_MAX_PLAYERS) {
      this.sendNow(conn, { t: 'reject', reason: 'full' });
      return;
    }
    this.strangers.delete(conn);
    this.admit(conn, message.key, message.name, message.look, message.view, now);
  }

  private admit(
    conn: Connection,
    key: string,
    wanted: string,
    look: number,
    view: number,
    now: number,
  ): void {
    const taken = [...this.members.values()].map((m) => m.name);
    const digits = parseInt(key.slice(0, 4), 16);
    const name = uniqueName(normalizePlayerName(wanted, digits), taken);
    const slots = new Set([...this.members.values()].map((m) => m.slot));
    let slot = 0;
    while (slots.has(slot)) slot++;
    this.refreshHostPose();
    // A returning guest comes back where it left, with its items; a new one next to the host.
    const known = this.departed.get(key);
    this.departed.delete(key);
    const start = known ? null : this.guestStart();
    const pose = known
      ? wrapPose(known.pose)
      : startPoseNear(this.reader, start?.pose ?? this.self.pose);
    const record = known?.record ?? start?.record ?? createPlayerRecord(this.o.mode);
    const moveMode: MoveMode = known && this.o.mode === 'creative' ? known.moveMode : 'walk';
    const member: Member = {
      id: this.nextId++,
      name,
      slot,
      look,
      key,
      conn,
      record,
      pose,
      fly: moveMode === 'fly',
      busy: false,
      lamp: 0,
      lampVersion: 0,
      sentLamp: new Map(),
      moveMode,
      poseVersion: 1,
      tpVersion: 1,
      sent: new Map(),
      queue: [],
      lastHeardMs: now,
      rttMs: null,
      errors: 0,
      rateCount: 0,
      rateStartMs: now,
      held: null,
      open: null,
      view,
      vitals: FRESH_VITALS,
      peaks: new PeakWindow(NET_FALL_WINDOW_MS),
      lastDrownMs: -Infinity,
      target: false,
      deadUntilMs: -Infinity,
      dead: false,
      arriving: false,
      shelteredUntilMs: 0,
    };
    member.peaks.note(now, pose.y);
    const others: PlayerInfo[] = [...this.members.values()].map((m) => ({
      id: m.id,
      name: m.name,
      slot: m.slot,
      look: m.look,
      host: m === this.self,
      pose: { ...m.pose },
    }));
    // The guest knows these poses from `welcome`: the relay starts after them.
    for (const m of this.members.values()) member.sent.set(m.id, m.poseVersion);
    this.members.set(member.id, member);
    this.memberList.push(member);
    this.byConn.set(conn, member);
    const parts = splitSnapshot(this.o.world.edits, this.o.world.states);
    // Welcome, parts and `ready` are queued in one go: no later `blocks` can overtake them.
    this.send(member, {
      t: 'welcome',
      id: member.id,
      slot,
      name,
      worldName: this.o.worldName,
      seed: this.o.world.seed,
      generatorVersion: this.o.world.generatorVersion,
      // Story rooms a (decision 14): a story world's base travels in `story`.
      options: this.o.world.gen.version === 5 ? null : optionsOf(this.o.world.gen),
      mode: this.o.mode,
      checksum: this.o.checksum,
      time: this.timeOfDay(now),
      frozen: this.frozenTime,
      players: others,
      record,
      pose,
      moveMode,
      parts: parts.length,
      progress: this.book,
      creatures: this.creatures?.welcomeFor(member.id, pose, now) ?? [],
      story: this.storyRef(),
      flags: sortedFlags(this.flags),
    });
    parts.forEach(({ chunks, states }, part) =>
      this.send(member, { t: 'snapshot', part, chunks, states }),
    );
    this.send(member, { t: 'ready' });
    for (const other of this.members.values()) {
      if (other !== member && other.conn)
        this.send(other, { t: 'joined', id: member.id, name, slot, look });
    }
    this.roster.add(member.id, name, slot, look, false, pose, now);
    this.roster.setFlags(member.id, member.fly, false);
    this.o.listener.onPeer({ kind: 'joined', id: member.id, name, slot });
  }

  /**
   * Story 3 H1: a story whose start gives a new player points, items or crafts gives them to
   * a guest who joins for the first time, at its start; null: a fresh guest next to the host.
   */
  private guestStart(): { record: PlayerRecord; pose: NetPose } | null {
    const story = this.worldStory();
    if (!story || this.o.mode !== 'gathering') return null;
    const { xp, items, crafted, yaw } = story.start;
    if (xp === undefined && items === undefined && crafted === undefined) return null;
    const [x, y, z] = layoutOf(story).start;
    return { record: storyStartRecord(story), pose: { x: x + 0.5, y, z: z + 0.5, yaw, pitch: 0 } };
  }

  /** The story of a story world (generator 5), else null. */
  private worldStory(): Story | null {
    const gen = this.o.world.gen;
    return gen.version === 5 ? (storyById(gen.story) ?? null) : null;
  }

  /** The world's story as the save records it (generator 5), else null. */
  private storyRef(): StoryRef | null {
    const gen = this.o.world.gen;
    if (gen.version !== 5) return null;
    const story = storyById(gen.story);
    return story ? { id: gen.story, version: story.version, base: gen.base } : null;
  }

  private remove(member: Member, reason: LeftReason): void {
    if (this.members.get(member.id) !== member || member === this.self) return;
    // A player who leaves has nothing open any more; the others at its chest learn it.
    const open = member.open;
    member.open = null;
    this.members.delete(member.id);
    this.dropFromList(member);
    // Camp 1b: the others may all be resting now.
    this.resting.delete(member.id);
    this.restChanged();
    this.creatures?.forget(member.id);
    if (open) this.sendViewers(open);
    if (member.conn) this.byConn.delete(member.conn);
    // A guest that comes back gets its items and its place again (saved with the world).
    this.departed.set(member.key, this.swept(this.entryOf(member, this.wallNow())));
    for (const other of this.members.values()) {
      if (other.conn) this.send(other, { t: 'left', id: member.id, reason });
    }
    this.roster.remove(member.id);
    this.o.listener.onPeer({ kind: 'left', id: member.id, name: member.name, reason });
  }

  // --- actions ---------------------------------------------------------------------------

  /** A guest's action beyond `ACTION_RATE_LIMIT` within one second is refused. */
  private overRate(member: Member, now: number): boolean {
    if (now - member.rateStartMs >= ACTION_RATE_WINDOW_MS) {
      member.rateStartMs = now;
      member.rateCount = 0;
    }
    member.rateCount++;
    return member.rateCount > ACTION_RATE_LIMIT;
  }

  /**
   * One action of a player, in order: behind a held `break`, held itself if it is a
   * little early, or decided at once.
   */
  private act(member: Member, action: Action, seq: number): void {
    if (member.held) {
      member.held.queue.push({ action, seq });
      return;
    }
    if (this.o.mode === 'gathering' && action.kind === 'break') {
      const block = this.reader.getBlock(action.x, action.y, action.z);
      // A hand lamp (Story 3 H5) has no time: like the torch it comes off at once.
      const required = breakTimeMs(block, heldItem(member.record));
      const due = breakDueMs(member.record, action, required, this.o.clock());
      if (due !== null) {
        member.held = { dueMs: due, queue: [{ action, seq }] };
        return;
      }
    }
    this.decide(member, action, seq);
  }

  /** Held actions whose `break` is due now are decided, in order. */
  private releaseHeld(now: number): void {
    for (const member of this.members.values()) {
      const held = member.held;
      if (!held || now < held.dueMs) continue;
      member.held = null;
      // A later `break` in the queue may be held again; what follows it waits behind it.
      for (const item of held.queue) this.act(member, item.action, item.seq);
    }
  }

  /** Validates and applies one action of a player; answers the sender, tells everyone. */
  private decide(member: Member, given: Action, seq: number): void {
    const now = this.o.clock();
    let action = given;
    if (action.kind === 'hurt' && member !== this.self && this.o.mode === 'gathering') {
      // A guest reports what its physics saw; the host keeps it plausible (plan 6.12).
      const checked = this.plausibleHurt(member, action, now);
      if (!checked) {
        this.send(member, { t: 'result', seq, ok: false, reason: 'invalid' });
        return;
      }
      action = checked;
    }
    this.refreshHostPose();
    const poses = [...this.members.values()].map((m) => m.pose);
    const ctx = {
      world: this.reader,
      mode: this.o.mode,
      pose: member.pose,
      record: member.record,
      players: poses,
      progress: this.book,
      states: this.reader,
      vitals: member.vitals,
      // Hunting (Phase 9 part C2): a guest aims at what it draws, late; the host's own player
      // hits what the sim holds now.
      creatures: this.creatures
        ? member === this.self
          ? this.creatures.reader
          : this.creatures.rewindReader
        : undefined,
      // Decision 13: the story's book locks recipes; decision 5: protection for the actor.
      tables: this.tables,
      storyFlags: this.story?.flags,
      rules: this.story?.rules,
      protectedAt: this.story?.protection(this.storyPlayer(member)),
      feeds: this.story?.feeding(this.storyPlayer(member)),
      handLamp: this.story?.handLamp(this.storyPlayer(member)),
      keepsake: this.story?.keepsake,
      coldFire: this.story?.coldFire,
      goesOut: this.story?.goesOut,
      lever: this.story?.leverAt(now),
      lock: this.story?.locking(this.storyPlayer(member)),
      journey: this.story?.journeys(this.storyPlayer(member)),
      keepLeaf: this.keepLeaf,
      time: this.timeOfDay(now),
      targeted: this.creatures ? isTargeted(this.creatures.sim, member.id) : false,
      darkNear: this.story?.rules?.sleep
        ? (x: number, y: number, z: number) =>
            this.creatures?.sim.darkPlaceNear(x, y, z, SLEEP_DARK_STEPS) ?? false
        : undefined,
      campfires: this.story ? this.story.campfires : true,
    };
    // Camp 1b: any other action ends a rest; so does one that only binds (Story 3 A3).
    if ((action.kind !== 'rest' || action.bind) && this.resting.delete(member.id))
      this.restChanged();
    const result = applyAction(ctx, action, now);
    // Events read the world before the action's blocks are set.
    const events = this.o.mode === 'gathering' ? eventsOf(action, result, ctx) : NO_EVENTS;
    const changed = new Set<Member>();
    let hit = false;
    let beaten: number | null = null;
    if (result.ok) {
      this.setBlocks(result.blocks);
      if (result.blocks.length > 0) {
        if (member !== this.self) this.roster.noteEdit(member.id);
        this.sendBlocks(result.blocks, member.id);
        this.o.listener.onBlocks(result.blocks);
      }
      // States after the blocks, and the guests learn them before any record.
      if (result.states && !movesWithinBag(action)) this.applyStates(result.states);
      if (action.kind === 'openChest')
        this.setOpen(member, { x: action.x, y: action.y, z: action.z });
      if (action.kind === 'closeChest') this.setOpen(member, null);
      if (result.vitals) member.vitals = result.vitals;
      // The killing hit's actor gets the drops (its record); the sim takes the hit on its
      // own clock, and every guest holding the creature hears of it at once.
      if (result.creature && this.creatures) {
        const { id, damage, killed, fromX, fromZ } = result.creature;
        this.creatures.sim.applyHit(id, { damage, killed, fromX, fromZ, by: member.id });
        this.creatures.noteHit(id);
        if (killed) {
          this.shareDrops(member, id, changed);
          beaten = this.creatures.sim.campDown(id);
        }
        hit = true;
      }
      if (result.player) {
        member.record = result.player;
        changed.add(member);
      }
      if (result.campfires) this.clearBindings(result.campfires, changed);
      if (result.rest === 'resting') this.startRest(member);
      if (result.travel) this.move(member, result.travel, now);
    }
    this.runProgress(member, events, changed);
    // Story rooms a (decision 9 a): the story looks at the world after every accepted action.
    let read: StoryRead | null = null;
    let hint = false;
    let used: readonly TellCode[] = [];
    if (beaten !== null) this.hostBeaten(member, beaten);
    if (result.ok && result.death) this.storyStep(member, (story) => story.warmBowl());
    if (result.ok && action.kind === 'pull') this.story?.pull(action, now);
    if (result.ok && action.kind === 'read') read = this.hostRead(member, action);
    else if (result.ok && action.kind === 'hint') this.hostHint(member, action.task);
    else if (result.ok && action.kind === 'rest') {
      hint = this.hostFireHint(member, result.fire === 'fed');
      used = this.hostFireUsed(member, action);
    } else if (result.ok && action.kind === 'travel')
      used = this.hostFireUsed(member, action, true);
    else if (result.ok && result.fed) this.hostFeed(member, result.fed);
    else if (result.ok && result.lock) this.hostUnlock(member, result.lock);
    else if (result.ok && this.story) this.settleStory(member);
    if (member === this.self) {
      this.o.listener.onResult(action, result);
    } else if (result.ok) {
      const death = result.death ? { death: { cause: result.death.cause } } : {};
      const lost = result.lost ? { lost: true as const } : {};
      // Polish 3: the hitter learns its own hit at once (the damage and the new health).
      const c = result.creature;
      const hitField = c ? { hit: [c.id, c.damage, c.health] as [number, number, number] } : {};
      if (c) this.readoutBytes += `,"hit":${JSON.stringify(hitField.hit)}`.length;
      // Decision 6: the reader's variant, not the text.
      const signField = read && read.index !== null ? { sign: read.index } : {};
      const newestField = typeof read?.newest === 'number' ? { newest: read.newest } : {};
      this.send(member, {
        t: 'result',
        seq,
        ok: true,
        notices: result.notices,
        ...death,
        ...lost,
        ...hitField,
        ...signField,
        ...newestField,
        ...(result.rest && isRefusal(result.rest) ? { rest: result.rest } : {}),
        ...(result.travel ? { travel: standCell(result.travel) } : {}),
      });
    } else {
      this.send(member, { t: 'result', seq, ok: false, reason: result.reason });
    }
    if (result.ok) {
      this.tell(member, [
        ...tellsOfResult(result),
        ...(hint ? (['fire.hint'] as const) : []),
        ...used,
        ...(result.death
          ? this.deathTells(member, result.death.cause, result.death.foodLost === true)
          : []),
      ]);
    }
    // The player's own screen learnt it from the result; the others get the notice.
    if (result.ok && result.death) this.announceDeath(member, result.death.cause, false);
    if (hit) this.sendCreatures(now);
  }

  /**
   * Story 3 H1 (`StoryRules.shareDrops`): the drops of a hostile creature the actor just killed
   * for everyone else who hit it, the dead too. Each is told, as the killer is by its result.
   */
  private shareDrops(actor: Member, id: number, changed: Set<Member>): void {
    const rules = this.story?.rules;
    const sim = this.creatures?.sim;
    const c = sim?.get(id);
    if (!rules?.shareDrops || !sim || !c?.species.hostile || this.o.mode !== 'gathering') return;
    const dead = { species: c.species.id, tier: c.tier };
    for (const striker of sim.strikersOf(id)) {
      const member = this.members.get(striker);
      if (!member || member === actor) continue;
      const { slots, lost, foodLeft } = takeDrops(
        member.record.slots,
        dead,
        sim.dropsOf(c),
        rules.foodMax,
      );
      const got = slots !== member.record.slots;
      if (lost) this.tell(member, ['drops.lost']);
      else if (foodLeft) this.tell(member, ['food.left']);
      else if (got) this.tell(member, ['drops.shared']);
      if (!got) continue;
      member.record = { ...member.record, slots };
      changed.add(member);
    }
  }

  // --- the campfire (Camp 1b) ----------------------------------------------------------

  /**
   * A campfire went: every record bound to its cell, the departed guests' entries too, loses
   * the binding. Records that changed are added to `changed` (their screens learn them).
   */
  private clearBindings(
    cells: readonly (readonly [number, number, number])[],
    changed: Set<Member>,
  ): void {
    for (const member of this.members.values()) {
      const next = withoutBinding(member.record, cells);
      if (next === member.record) continue;
      member.record = next;
      changed.add(member);
    }
    for (const [key, entry] of this.departed) {
      const next = withoutBinding(entry.record, cells);
      if (next !== entry.record) this.departed.set(key, { ...entry, record: next });
    }
  }

  private startRest(member: Member): void {
    const { x, y, z } = member.pose;
    this.resting.set(member.id, { x, y, z });
    this.restChanged();
  }

  /**
   * Ends the rests that day or a step away ended (every update): the player who moved more
   * than `REST_MOVE_SLACK` from its spot, and everyone once the night is over.
   */
  private checkRests(now: number): void {
    if (this.resting.size === 0) return;
    this.refreshHostPose();
    if (!isNight(this.timeOfDay(now))) {
      this.resting.clear();
      this.restChanged();
      return;
    }
    let ended = false;
    for (const [id, spot] of this.resting) {
      const member = this.members.get(id);
      if (!member || movedAway(spot, member.pose)) {
        this.resting.delete(id);
        ended = true;
      }
    }
    if (ended) this.restChanged();
  }

  /**
   * The resting set changed: when every player of the room rests the night is skipped (every
   * rest ends), otherwise a changed set goes out as one `rest` message per guest. A player
   * who lies dead does not rest, so it holds the skip back.
   */
  private restChanged(): void {
    const ids = [...this.resting.keys()].sort((a, b) => a - b);
    const total = this.members.size;
    if (ids.length > 0 && ids.length === total) {
      this.resting.clear();
      this.restAnnounced = [];
      const sleepers = [...this.members.values()];
      if (this.story) this.story.time = this.timeOfDay();
      const players = sleepers.map((m) => this.storyPlayer(m));
      const night = this.story?.sleep(players, this.o.clock()) ?? null;
      const time = night?.time ?? REST_MORNING_TIME;
      this.setTime(time);
      for (const member of this.members.values()) {
        this.send(member, { t: 'rest', resting: [], time });
      }
      this.o.listener.onPeer({ kind: 'rest', resting: [], total, skipped: true, time });
      if (night) this.wake(sleepers, night);
      return;
    }
    if (
      ids.length === this.restAnnounced.length &&
      ids.every((id, i) => id === this.restAnnounced[i])
    ) {
      return;
    }
    this.restAnnounced = ids;
    for (const member of this.members.values()) this.send(member, { t: 'rest', resting: ids });
    this.o.listener.onPeer({ kind: 'rest', resting: ids, total, skipped: false });
  }

  /** Story 3 H3: what the night gave each player: health, the flags for all, its own words. */
  private wake(sleepers: readonly Member[], { slept, step }: Night): void {
    sleepers.forEach((member, i) => {
      if (slept[i].record !== member.record) this.setRecord(member, slept[i].record);
    });
    const batch = this.beginStory(this.self);
    if (batch && step) {
      // The step is applied already: it is told as one change.
      const set = new Set(step.changes.map((c) => c.flag));
      batch.before = new Set([...batch.before].filter((f) => !set.has(f)));
      this.storyRound(batch, step);
      this.runSettle(batch);
      this.endStory(batch);
    }
    sleepers.forEach((member, i) => this.tell(member, slept[i].tells));
  }

  /** The ids of the players who rest now (tests, the pause menu's list). */
  restingIds(): number[] {
    return [...this.resting.keys()].sort((a, b) => a - b);
  }

  // --- health (Phase 9 part B2) --------------------------------------------------------

  /**
   * A guest's `hurt` as the host accepts it: a fall capped to the drop its poses allow, a
   * drowning tick at most once per interval (else null: refused `invalid`).
   */
  private plausibleHurt(member: Member, action: HurtAction, now: number): HurtAction | null {
    if (action.cause === 'fall') {
      const cap = Math.max(0, member.peaks.peak(now) - member.pose.y + NET_FALL_MARGIN);
      return action.blocks <= cap ? action : { ...action, blocks: cap };
    }
    if (action.cause === 'drown') {
      if (now - member.lastDrownMs < DROWN_INTERVAL_MS - NET_DROWN_SLACK_MS) return null;
      member.lastDrownMs = now;
    }
    return action;
  }

  /** Regeneration on the host's clock for everyone below full (one record per point). */
  private regenerateAll(now: number): void {
    if (this.closed || this.o.mode !== 'gathering') return;
    for (const member of this.members.values()) {
      const rules = this.story?.rules;
      member.vitals = noteHealth(member.vitals, member.record.health, now, rules);
      if (member.record.health >= maxHealthOf(member.record, rules)) continue;
      const next = regenerate(member.record, member.vitals, now, rules);
      member.vitals = next.vitals;
      if (next.record !== member.record) this.setRecord(member, next.record);
    }
  }

  /** A player's record changed outside an action: its screen learns it. */
  private setRecord(member: Member, record: PlayerRecord): void {
    member.record = record;
    if (member === this.self) this.o.listener.onPlayer(this.local.view(record));
    else this.send(member, { t: 'record', record });
  }

  /**
   * Damage from the room itself (9C–9E: a creature's hit, by the host's sim): the same
   * `applyDamage` and death path as a `hurt`. Returns whether the player died; nothing
   * happens in Creative, after closing or for an id that is not in the room.
   */
  damage(id: number, damage: Damage): boolean {
    const member = this.members.get(id);
    if (!member || this.closed || this.o.mode !== 'gathering') return false;
    const rules = this.story?.rules;
    const out = applyDamage(member.record, member.vitals, damage, this.o.clock(), rules);
    if (out.vitals.lastDamageMs !== member.vitals.lastDamageMs && this.resting.delete(id)) {
      this.restChanged();
    }
    member.vitals = out.vitals;
    if (out.record !== member.record) this.setRecord(member, out.record);
    if (!out.died) return false;
    // Story 3 H4: a cold bowl burns before the player wakes at it.
    this.storyStep(member, (story) => story.warmBowl());
    // No result tells this player: its screen learns the death like the others.
    if (member === this.self) this.o.listener.onDeath?.(out.died);
    this.announceDeath(member, out.died, true);
    this.tell(member, this.deathTells(member, out.died, out.foodLost === true, damage.by));
    return true;
  }

  /** Everyone else in the room learns of a death (`died`); the host's screen shows it too. */
  private announceDeath(member: Member, cause: DamageCause, toVictim: boolean): void {
    // Hostile creatures let go of it at once and leave it alone while it lies dead.
    member.deadUntilMs = this.o.clock() + DEATH_OVERLAY_MS;
    member.dead = true;
    member.target = false;
    if (this.resting.delete(member.id)) this.restChanged();
    this.creatures?.playerGone(member.id);
    for (const other of this.members.values()) {
      if (!other.conn || (other === member && !toVictim)) continue;
      this.send(other, { t: 'died', id: member.id, cause });
    }
    if (member !== this.self) {
      this.o.listener.onPeer({ kind: 'died', id: member.id, name: member.name, cause });
    }
  }

  // --- chests (Phase 8 part B3a) -------------------------------------------------------

  /**
   * Sets an action's states in the world and tells every guest the changed slots (`chest`)
   * or that a chest is gone; the viewers of a gone chest have nothing open any more.
   */
  private applyStates(changes: readonly StateChange[]): void {
    const messages: HostMessage[] = [];
    for (const c of changes) {
      // What the guests hold now: the stored state, or the derived one (a generator 4 loot
      // chest's contents, else an empty chest), which every guest derives alike (B3b).
      const before = this.o.world.stateFor(Block.CHEST, c.x, c.y, c.z) ?? emptyChest();
      this.o.world.setState(c.x, c.y, c.z, c.state);
      messages.push(
        c.state
          ? { t: 'chest', x: c.x, y: c.y, z: c.z, slots: changedSlots(before, c.state) }
          : { t: 'chest', x: c.x, y: c.y, z: c.z, gone: true },
      );
    }
    this.story?.noteStates(changes);
    for (const member of this.members.values()) {
      if (!member.conn) continue;
      for (const message of messages) this.send(member, message);
    }
    this.o.listener.onStates?.(changes);
    for (const c of changes) if (c.state === null) this.closeChestAt(c);
  }

  /** The chest a player has open: the viewers of the old and the new chest learn it. */
  private setOpen(member: Member, cell: Cell | null): void {
    const old = member.open;
    if (sameCell(old, cell) || (old === null && cell === null)) return;
    member.open = cell;
    if (old) this.sendViewers(old);
    if (cell) this.sendViewers(cell);
  }

  /** A chest was broken: nobody has it open; its viewers get an empty list. */
  private closeChestAt(cell: Cell): void {
    const viewers = [...this.members.values()].filter((m) => sameCell(m.open, cell));
    for (const member of viewers) {
      member.open = null;
      this.tellViewers(member, cell, []);
    }
  }

  /** Every player who has the chest open learns who has it open. */
  private sendViewers(cell: Cell): void {
    const viewers = [...this.members.values()].filter((m) => sameCell(m.open, cell));
    const ids = viewers.map((m) => m.id);
    for (const member of viewers) this.tellViewers(member, cell, ids);
  }

  private tellViewers(member: Member, cell: Cell, ids: number[]): void {
    const { x, y, z } = cell;
    if (member === this.self) this.o.listener.onViewers?.({ x, y, z, ids });
    else this.send(member, { t: 'viewers', x, y, z, ids });
  }

  /** Who has the chest in a cell open (tests and the F3 overlay). */
  viewersOf(x: number, y: number, z: number): number[] {
    const cell = { x, y, z };
    return [...this.members.values()].filter((m) => sameCell(m.open, cell)).map((m) => m.id);
  }

  // --- progress (Phase 8 part A2) ------------------------------------------------------

  /** The id of a member in the progress step: the host's own player is the local one. */
  private progressId(member: Member): string {
    return member === this.self ? LOCAL_PLAYER_ID : String(member.id);
  }

  private memberOfProgressId(id: string): Member | undefined {
    return id === LOCAL_PLAYER_ID ? this.self : this.members.get(Number(id));
  }

  /**
   * Runs a player's events through the progress step with everyone in the room present,
   * then reports what changed: records (`changed` holds those changed before), the book.
   */
  private runProgress(
    actor: Member,
    events: readonly ProgressEvent[],
    changed: Set<Member> = new Set(),
  ): void {
    const before = this.book;
    const outcomes: ProgressOutcome[] = [];
    this.stepBook(actor, events, outcomes, changed);
    this.reportProgress(actor, before, outcomes, changed);
  }

  /**
   * The progress step of a player's events, without reporting: the book and the records
   * change, `outcomes` and `changed` collect. In a story world a chapter that opens counts
   * the flags set before it (a flag event, as `LocalSession`).
   */
  private stepBook(
    actor: Member,
    events: readonly ProgressEvent[],
    outcomes: ProgressOutcome[],
    changed: Set<Member>,
  ): void {
    const queue = [...events];
    for (let i = 0; i < queue.length; i++) {
      const present = [...this.members.values()].map((m) => ({
        id: this.progressId(m),
        record: m.record,
      }));
      const step = stepProgress(
        this.book,
        { id: this.progressId(actor), record: actor.record },
        queue[i],
        present,
        this.tables,
      );
      if (step.progress === this.book && step.records.length === 0) continue;
      this.book = step.progress;
      for (const { id, record } of step.records) {
        const member = this.memberOfProgressId(id);
        if (!member) continue;
        member.record = filledAtLevelUp(member.record, record, this.story?.rules);
        changed.add(member);
      }
      // Rooms name the player who finished a task.
      for (const o of step.outcomes) {
        outcomes.push(o.kind === 'taskDone' ? { ...o, by: actor.name } : o);
      }
      if (this.story && step.outcomes.some((o) => o.kind === 'chapterDone')) {
        queue.push({ kind: 'flag', flags: this.story.flags });
      }
    }
  }

  /** What a progress step changed, to the host's screen and every guest (at most one `progress`). */
  private reportProgress(
    actor: Member,
    before: WorldProgress,
    outcomes: readonly ProgressOutcome[],
    changed: Set<Member>,
  ): void {
    // The host's own record first: its screen reads it when the book is reported.
    if (changed.has(this.self)) this.o.listener.onPlayer(this.local.view(this.self.record));
    if (this.book !== before || outcomes.length > 0) {
      this.o.listener.onProgress?.(this.book, outcomes);
    }
    // At most one `progress` per action; the guests' records follow (their notices: the
    // task first, then their level).
    if (this.book !== before) {
      const done: TaskDoneBy[] = [];
      for (const o of outcomes) {
        if (o.kind === 'taskDone') done.push({ task: o.task, by: actor.name });
      }
      this.broadcastProgress(done);
    }
    for (const member of changed) {
      if (member !== this.self) this.send(member, { t: 'record', record: member.record });
    }
  }

  // --- the story (Story rooms a) -------------------------------------------------------

  /** Story 3 A2: when a story that reads the light last looked without anybody's action. */
  private lightLookMs = -Infinity;

  /** A member as the story sees it: its last pose and its record. */
  private storyPlayer(member: Member): StoryPlayer {
    return { feet: member.pose, record: member.record, dead: member.dead };
  }

  /** Story 3 A2: the light of a cell in the side world; null where that holds none. */
  private sideLight(x: number, y: number, z: number): number | null {
    return this.creatures?.side.getLight(x, y, z) ?? null;
  }

  /** The host's own story step, once per simulation step of its screen (decision 9 c). */
  noteHostStory(): void {
    if (this.closed || !this.story) return;
    this.settleStory(this.self);
  }

  /** Story 3 A3: the fire road as the host's own player finds it; null without one. */
  hostRoad(): ReturnType<StoryRunner['road']> {
    return this.story?.road(this.storyPlayer(this.self)) ?? null;
  }

  /** Whether a cell is protected for the host's own player now (its screen's notice). */
  hostProtectedAt(x: number, y: number, z: number, edit?: CellEdit): boolean {
    if (!this.story?.anyProtection) return false;
    this.refreshHostPose();
    return this.story.protectedAt(x, y, z, this.storyPlayer(this.self), edit);
  }

  get anyProtection(): boolean {
    return this.story?.anyProtection ?? false;
  }

  /** One settle with every player, caused by `actor` (decision 9), reported once. */
  private settleStory(actor: Member): void {
    const batch = this.beginStory(actor);
    if (!batch) return;
    this.runSettle(batch);
    this.endStory(batch);
  }

  /**
   * An accepted `read` (decision 6): the variant with the reader's context and the flags
   * before the read, its `sets`, then the triggers, all one settle. The host's own screen
   * gets `onSign` first, as alone; a guest's `result` carries the variant.
   */
  private hostRead(member: Member, cell: Cell): StoryRead | null {
    const where = { x: cell.x, y: cell.y, z: cell.z };
    const batch = this.beginStory(member);
    if (!this.story || !batch) {
      if (member === this.self) this.o.listener.onSign?.(where, null);
      return null;
    }
    const read = this.story.read(where, this.storyPlayer(member));
    if (member === this.self) this.o.listener.onSign?.(where, read.view);
    if (read.step) this.storyRound(batch, read.step);
    this.runSettle(batch);
    this.endStory(batch);
    return read;
  }

  /** An accepted `hint` (Guide 1a): the level's flag goes out like any flag change. */
  private hostHint(member: Member, task: number): void {
    const batch = this.beginStory(member);
    if (!this.story || !batch) return;
    const step = this.story.openHint(task);
    if (step) this.storyRound(batch, step);
    this.runSettle(batch);
    this.endStory(batch);
  }

  /**
   * An accepted `rest`, then the settle: whether this use of a fire is the first with fuel
   * carried (Trial 1c), so that its hint is told to this player.
   */
  private hostFireHint(member: Member, fed: boolean): boolean {
    const batch = this.beginStory(member);
    if (!this.story || !batch) return false;
    const step = this.story.fireHint(member.record, fed);
    if (step) this.storyRound(batch, step);
    this.runSettle(batch);
    this.endStory(batch);
    return step !== null;
  }

  /**
   * Story 3 H6: the fire a player bound itself to says where it wakes, once of each kind. A3: a
   * journey (`travelled`, from the bowl in `cell`) bound it to the other one.
   */
  private hostFireUsed(member: Member, cell: Cell, travelled = false): readonly TellCode[] {
    let tells: readonly TellCode[] = [];
    this.storyStep(member, (story) => {
      const used = travelled
        ? story.travelled(cell, member.record)
        : story.fireUsed(cell, member.record);
      tells = used?.tells ?? [];
      return used?.step ?? null;
    });
    return tells;
  }

  /** Story 3 H4: a block fed to a cell of the story: its flags go out like any flag change. */
  private hostFeed(member: Member, cell: FedCell): void {
    this.storyStep(member, (story) => story.feed(cell, this.storyPlayer(member)));
  }

  /** Story 3 A1: a lock was used: what it sets goes out like any flag change. */
  private hostUnlock(member: Member, use: LockUse): void {
    this.storyStep(member, (story) => story.unlock(use));
  }

  /** One flag step of the runner outside its triggers, then the settle, reported once. */
  private storyStep(member: Member, change: (story: StoryRunner) => StoryStep | null): void {
    const batch = this.beginStory(member);
    if (!this.story || !batch) return;
    const step = change(this.story);
    if (step) this.storyRound(batch, step);
    this.runSettle(batch);
    this.endStory(batch);
  }

  /**
   * What a death cost the player and teaches it, for its waking (Trial 1c, Story 3 H6). The
   * words are the player's own, the flags that count them the world's.
   */
  private deathTells(
    member: Member,
    cause: DamageCause,
    foodLost: boolean,
    by?: Attacker,
  ): TellCode[] {
    if (!this.story?.rules?.death) return [];
    const atFire = campfireStand(member.record.respawn, this.reader) !== null;
    const dead = { record: member.record, cause, by, foodLost, atFire };
    let tells: TellCode[] = [];
    this.storyStep(member, (story) => {
      const words = story.death(dead);
      tells = words.tells;
      return words.step;
    });
    return tells;
  }

  /** Words for one player alone (Story 3 H1): its own screen, or one `tell` to the guest. */
  private tell(member: Member, codes: readonly TellCode[]): void {
    if (codes.length === 0) return;
    if (member === this.self) this.o.listener.onTell?.(codes);
    else this.send(member, { t: 'tell', codes: codes.slice(0, TELL_CODES_MAX) });
  }

  /** Trial 1b: a closed ground's camp was beaten: its flag goes out like any flag change. */
  private hostBeaten(member: Member, simId: number): void {
    const batch = this.beginStory(member);
    if (!this.story || !batch) return;
    const step = this.story.beatCamp(simId);
    if (step) this.storyRound(batch, step);
    this.runSettle(batch);
    this.endStory(batch);
  }

  private beginStory(actor: Member): StoryBatch | null {
    if (!this.story) return null;
    return {
      actor,
      before: this.story.flags,
      fired: [],
      said: [],
      saidIds: [],
      outcomes: [],
      book: this.book,
      changed: new Set(),
    };
  }

  private runSettle(batch: StoryBatch): void {
    const story = this.story;
    if (!story) return;
    this.refreshHostPose();
    story.time = this.timeOfDay();
    story.settle(
      () => this.memberList.map((m) => this.storyPlayer(m)),
      (step) => this.storyRound(batch, step),
    );
    // Story 3 H6: what each player is told by itself.
    const noticed = story.notices(this.memberList.map((m) => this.storyPlayer(m)));
    if (noticed) {
      this.storyRound(batch, noticed.step);
      this.memberList.forEach((member, i) => this.tell(member, noticed.tells[i]));
    }
  }

  /** One round that changed flags: collected, and the book's flag event (Adventure). */
  private storyRound(batch: StoryBatch, step: StoryStep): void {
    batch.fired.push(...step.fired);
    batch.said.push(...step.said);
    batch.saidIds.push(...step.saidIds);
    if (this.o.mode !== 'gathering' || step.changes.length === 0) return;
    this.stepBook(
      batch.actor,
      [{ kind: 'flag', flags: step.state.flags }],
      batch.outcomes,
      batch.changed,
    );
  }

  /**
   * Reports a settle (decision 8): the host's screen, then exactly one `flags` to every
   * guest, the story camps (decision 10), the appearing blocks, then the book (one `progress`
   * at most) and the records. A settle that changed nothing sends nothing.
   */
  private endStory(batch: StoryBatch): void {
    const story = this.story;
    if (!story) return;
    const changes = flagChanges(batch.before, story.flags);
    if (changes.length > 0 || batch.said.length > 0) {
      this.o.listener.onFlags?.(story.flags, changes, batch.fired, batch.said);
      const set = changes.filter((c) => c.set).map((c) => c.flag);
      const clear = changes.filter((c) => !c.set).map((c) => c.flag);
      const said = batch.saidIds.slice(-STORY_SAID_MAX);
      for (const member of this.members.values()) {
        if (member.conn) this.send(member, { t: 'flags', set, clear, said });
      }
      this.syncStoryCamps();
    }
    this.appear(batch.actor);
    this.reportProgress(batch.actor, batch.book, batch.outcomes, batch.changed);
  }

  /**
   * Story 3 H1: the story's appearing blocks follow the settle just made, as alone: ordinary
   * edits of the host's world, told as an ordinary `blocks` (by nobody: no figure swings its
   * arm). A cell a player of the room stands in waits for a later settle.
   */
  private appear(actor: Member): void {
    const changes = this.story?.appear(this.storyPlayer(actor), this.o.clock()) ?? [];
    if (changes.length === 0) return;
    this.setBlocks(changes);
    this.sendBlocks(changes, NOBODY);
    this.o.listener.onBlocks(changes);
  }

  /** Decision 10: the room's sim holds the camps whose condition holds now. */
  private syncStoryCamps(): void {
    if (!this.story || !this.creatures) return;
    // Story 3 H2 and H3: the dark areas that are there now, lit on the side for a guest.
    this.creatures.setDarkAreas(
      darkAreasOf(this.worldStory(), this.story.context(this.storyPlayer(this.self))),
    );
    this.creatures.sim.setHostileRules(hostileRulesOf(this.story.rules));
    const camps = this.story.campsHolding(this.storyPlayer(this.self));
    if (camps) this.creatures.sim.setStoryCamps(camps);
  }

  /** The feet Y of the host's own player, once per simulation step (reach tasks). */
  noteHostPose(y: number): void {
    if (this.closed || this.o.mode !== 'gathering') return;
    this.runProgress(this.self, [{ kind: 'pose', y }]);
  }

  /** Story 3 A5: as `LocalSession.noteUpdated`, for a room opened before the world's first step. */
  noteHostUpdated(): void {
    if (this.closed || this.o.mode !== 'gathering' || !this.story) return;
    this.runProgress(this.self, [{ kind: 'flag', flags: this.story.flags }]);
  }

  /**
   * Test tool (`setProgress`): replaces the world's task book past the action layer;
   * everyone learns it.
   */
  replaceBook(progress: WorldProgress): void {
    this.book = progress;
    this.o.listener.onProgress?.(progress, []);
    this.broadcastProgress([]);
  }

  private broadcastProgress(done: TaskDoneBy[]): void {
    for (const member of this.members.values()) {
      if (member.conn) this.send(member, { t: 'progress', progress: this.book, done });
    }
  }

  /** The host's own action, from its local door. */
  actLocal(action: Action): void {
    this.releaseHeld(this.o.clock());
    this.act(this.self, action, 0);
  }

  /** The clock of the host's own screen. */
  localNow(): number {
    return (this.o.localClock ?? this.o.clock)();
  }

  /** The host's own action could not even be decoded. */
  reportInvalid(action: Action): void {
    this.o.listener.onResult(action, { ok: false, reason: 'invalid' });
  }

  /**
   * Test tool: a guest's record and a way to replace it past the action layer (the
   * guest gets it as from an action); null for an id that is no guest.
   */
  guestRecordDoor(
    id: number,
  ): { record: PlayerRecord; replaceRecord(record: PlayerRecord): void } | null {
    const member = this.members.get(id);
    if (!member || member === this.self) return null;
    return {
      record: member.record,
      replaceRecord: (record) => {
        member.record = record;
        this.send(member, { t: 'record', record });
      },
    };
  }

  /** Test tool: the host's record past the action layer. */
  replaceHostRecord(record: PlayerRecord): void {
    this.self.record = record;
    this.o.listener.onPlayer(this.local.view(record));
  }

  /** Leaf decay (Camp 1a): placed leaves and story placements never decay. */
  private readonly keepLeaf = (x: number, y: number, z: number): boolean =>
    isEditedCell(this.o.world.edits, x, y, z) || (this.story?.inPlacement(x, y, z) ?? false);

  /** Sets blocks in the host's world; the copies of its chunks follow. */
  private setBlocks(changes: readonly BlockChange[]): void {
    for (const c of changes) {
      this.o.world.setBlock(c.x, c.y, c.z, c.id);
      this.noteEdit(c);
    }
    this.story?.noteEdits(changes);
  }

  /** The copies of the host's chunks follow a block: the reader's, the lit side world's (H2). */
  private noteEdit({ x, y, z, id }: BlockChange): void {
    this.reader.noteEdit(x, y, z, id);
    this.creatures?.side.noteEdit(x, y, z, id);
  }

  private sendBlocks(changes: readonly BlockChange[], by: number = this.self.id): void {
    if (changes.length === 0) return;
    const flat: number[] = [];
    for (const c of changes) flat.push(c.x, c.y, c.z, c.id);
    for (const member of this.members.values()) {
      if (member.conn) this.send(member, { t: 'blocks', by, changes: flat });
    }
  }

  // --- poses -----------------------------------------------------------------------------

  private receivePose(
    member: Member,
    raw: NetPose,
    teleport: boolean,
    flags: PoseFlags,
    now: number,
  ): void {
    const pose = validPose(raw);
    if (!pose) return;
    if (member.arriving && !teleport) return;
    member.arriving = false;
    const p: NetPose = { x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw, pitch: pose.pitch };
    // An absent `held` means the level did not change (the guest sends it when it does).
    const light = flags.held ?? member.lamp;
    const sameFlags =
      flags.fly === member.fly && flags.busy === member.busy && light === member.lamp;
    if (samePose(p, member.pose) && sameFlags && !teleport) return;
    member.pose = p;
    member.fly = flags.fly;
    member.busy = flags.busy;
    if (light !== member.lamp) member.lampVersion++;
    member.lamp = light;
    member.poseVersion++;
    member.peaks.note(now, p.y);
    if (teleport) {
      member.tpVersion = member.poseVersion;
      member.dead = false;
    }
    this.roster.push(member.id, p, now, teleport);
    // The defender's grace: a pose in a held strike's window may make it miss.
    this.creatures?.notePose(member.id, p, now);
    this.roster.setFlags(member.id, flags.fly, flags.busy, light);
    // The reach tasks of the book read the feet; nothing happens unless one is open.
    if (this.o.mode === 'gathering') this.runProgress(member, [{ kind: 'pose', y: p.y }]);
    // Decision 9 b: a guest's entry is seen at its own pose (the credit goes to it).
    if (this.story) this.settleStory(member);
    // A host without frames relays from here.
    this.relay(now);
  }

  /**
   * Story 3 A3: a player travelled: it is at the new place at once, for everybody and for what hunts
   * it, and nothing begun at the old one reaches it. The host's own screen moves itself as soon as it
   * hears the result, in this same step.
   */
  private move(member: Member, { x, y, z }: Stand, now: number): void {
    this.creatures?.playerGone(member.id);
    this.setOpen(member, null);
    if (member === this.self) return;
    member.pose = { ...member.pose, x, y, z };
    member.poseVersion++;
    member.tpVersion = member.poseVersion;
    member.arriving = true;
    member.shelteredUntilMs = now + ROAD_SHELTER_MS;
    // No fall is as deep as the way between two bowls.
    member.peaks.clear();
    member.peaks.note(now, y);
    this.roster.push(member.id, member.pose, now, true);
  }

  private refreshHostPose(): void {
    const pose = this.o.hostPose();
    const flags = this.o.hostFlags?.() ?? { fly: false, busy: false };
    const self = this.self;
    const light = flags.held ?? 0;
    if (
      samePose(pose, self.pose) &&
      flags.fly === self.fly &&
      flags.busy === self.busy &&
      light === self.lamp
    ) {
      return;
    }
    self.pose = { x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw, pitch: pose.pitch };
    self.fly = flags.fly;
    self.busy = flags.busy;
    if (light !== self.lamp) self.lampVersion++;
    self.lamp = light;
    self.poseVersion++;
  }

  /** Changed poses to every guest, at most `POSE_SEND_HZ` times a second, never back. */
  private relay(now: number): void {
    if (now - this.lastRelayMs < 1000 / POSE_SEND_HZ) return;
    this.lastRelayMs = now;
    this.refreshHostPose();
    for (const to of this.members.values()) {
      if (!to.conn) continue;
      const poses: RelayedPose[] = [];
      for (const from of this.members.values()) {
        if (from === to) continue;
        const sent = to.sent.get(from.id) ?? 0;
        if (from.poseVersion <= sent) continue;
        poses.push({
          id: from.id,
          ...compactPose(from.pose),
          tp: from.tpVersion > sent,
          fly: from.fly,
          busy: from.busy,
          ...(from.lampVersion > (to.sentLamp.get(from.id) ?? 0) ? { held: from.lamp } : {}),
        });
        to.sentLamp.set(from.id, from.lampVersion);
        to.sent.set(from.id, from.poseVersion);
      }
      if (poses.length > 0) this.send(to, { t: 'poses', poses });
    }
  }

  // --- creatures (Phase 9 part A2) ------------------------------------------------------

  private dropFromList(member: Member): void {
    const i = this.memberList.indexOf(member);
    if (i >= 0) this.memberList.splice(i, 1);
  }

  /**
   * Ticks the creatures up to the clock with everyone's pose, and sends each guest the
   * changes in its interest set at `CREATURE_SEND_HZ`. Frames and message handlers call it.
   */
  private stepCreatures(now: number): void {
    const creatures = this.creatures;
    if (!creatures || this.closed) return;
    this.refreshHostPose();
    const adventure = this.o.mode === 'gathering';
    for (const m of this.memberList) {
      const screen = m === this.self ? (this.o.hostTarget?.() ?? true) : true;
      const sheltered = m.arriving && now < m.shelteredUntilMs;
      m.target = adventure && screen && now >= m.deadUntilMs && !sheltered;
    }
    creatures.sim.setTime(this.timeOfDay(now));
    if (this.story?.rules?.sleep?.midnight)
      creatures.sim.setMidnight(this.story.midnightHold(this.o.clock()));
    creatures.advance(now, this.memberList);
    // A wind-up or a slam goes to the guests at once (the early wind-up).
    if (creatures.urgent.size > 0) {
      this.sendCreatures(now, creatures.urgent);
      creatures.urgent.clear();
    }
    if (!creatures.sendDue(now)) return;
    this.sendCreatures(now);
  }

  /**
   * Each guest's changed creatures now (the send round, or at once after a hit); with
   * `only`, just those creatures (a wind-up or a slam, Phase 9 part D2).
   */
  private sendCreatures(now: number, only: ReadonlySet<number> | null = null): void {
    const creatures = this.creatures;
    if (!creatures || this.closed || this.members.size < 2) return;
    for (const member of this.members.values()) {
      if (!member.conn) continue;
      const message = creatures.messageFor(member.id, member.pose, now, only);
      if (message) this.send(member, message);
    }
  }

  // --- sending ---------------------------------------------------------------------------

  private send(member: Member, message: HostMessage): void {
    if (!member.conn) return;
    member.queue.push(encodeMessage(message));
    this.flush(member);
  }

  /** A message to a connection that is no member (an answer, a refusal). */
  private sendNow(conn: Connection, message: HostMessage): void {
    conn.send(encodeMessage(message));
  }

  private flush(member: Member): void {
    const conn = member.conn;
    if (!conn || !conn.open) return;
    while (member.queue.length > 0 && conn.bufferedAmount() < NET_QUEUE_HIGH_WATER) {
      const text = member.queue.shift();
      if (text !== undefined) conn.send(text);
    }
  }
}

/** The host's own player as a `Session`: its actions take the same path as a guest's. */
export class HostLocalSession implements Session {
  private readonly host: HostSession;
  private readonly clock = new BreakClock();
  /** The host's record as its screen sees it: break start times on the screen's clock. */
  private shown: { raw: PlayerRecord; view: PlayerRecord } | null = null;

  constructor(host: HostSession) {
    this.host = host;
  }

  get record(): PlayerRecord {
    return this.view(this.host.hostRecord);
  }

  /** The record with the break start on the screen's clock (cached per record). */
  view(raw: PlayerRecord): PlayerRecord {
    if (this.shown?.raw !== raw) this.shown = { raw, view: this.clock.view(raw) };
    return this.shown.view;
  }

  submit(action: Action): void {
    const decoded = decodeAction(action);
    if (!decoded.ok) {
      this.host.reportInvalid(action);
      return;
    }
    this.clock.noteSubmit(decoded.action, this.host.localNow());
    this.host.actLocal(decoded.action);
  }

  /** Test tool (`give`, `clearInventory`). */
  replaceRecord(record: PlayerRecord): void {
    this.host.replaceHostRecord(record);
  }

  /** The world's flags (Story rooms a). */
  get flags(): ReadonlySet<string> {
    return this.host.flags;
  }

  /**
   * The host's story step, once per simulation step from `Game` (decision 9 c). The room
   * judges at its own time of day and the host's pose; the screen's values are not needed.
   */
  noteStory(_pose: StoryPose): void {
    this.host.noteHostStory();
  }

  /** Story 3 A5: the first step of a world saved by an older version is over. */
  noteUpdated(): void {
    this.host.noteHostUpdated();
  }

  /** Story 3 A3: the fire road as the host's own player finds it. */
  fireRoad(): ReturnType<StoryRunner['road']> {
    return this.host.hostRoad();
  }

  /** Whether a cell is protected for the host's own player now (its screen's notice). */
  protectedAt(x: number, y: number, z: number, edit?: CellEdit): boolean {
    return this.host.hostProtectedAt(x, y, z, edit);
  }

  get anyProtection(): boolean {
    return this.host.anyProtection;
  }

  /** The player's feet Y, once per simulation step from `Game`: the reach tasks. */
  notePose(y: number): void {
    this.host.noteHostPose(y);
  }

  /** Test tool (`setProgress`): the world's task book past the action layer. */
  replaceProgress(progress: WorldProgress): void {
    this.host.replaceBook(progress);
  }
}
