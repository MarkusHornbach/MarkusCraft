// The multiplayer protocol (Phase 6 part B): message types, encoding and a validating
// decoder for each direction. Decoding never throws.
import { type RestRefusal, isRefusal } from '../health/rest';
import { type Action, COORD_LIMIT, decodeAction } from '../actions/actions';
import type { Notice, RejectReason } from '../actions/apply';
import { GAME_MODES, type GameMode, type PlayerRecord } from '../actions/playerRecord';
import {
  CHEST_SLOTS,
  CHUNK_VOLUME,
  MAX_MESSAGE_BYTES,
  MAX_PITCH,
  NET_MAX_PLAYERS,
  PLAYER_NAME_MAX,
  POSE_LIMIT_XZ,
  POSE_MAX_Y,
  POSE_MIN_Y,
  RENDER_DISTANCE_MAX,
  RENDER_DISTANCE_MIN,
  CREATURE_CAP,
  CREATURE_DELTA_MAX,
  CREATURE_HEALTH_LIMIT,
  FLAGS_MAX,
  LIGHT_MAX,
  SIGN_TEXTS_MAX,
  STACK_SIZE,
  STORY_NEWEST_MAX,
  STORY_SAID_MAX,
  TELL_CODES_MAX,
  WORLD_HEIGHT,
  WORLD_NAME_MAX,
} from '../game/config';
import { LOOK_COUNT } from '../player/looks';
import type { MoveMode } from '../player/player';
import type { WorldProgress } from '../progress/progress';
import {
  type StoryRef,
  decodePlayer,
  decodeProgress,
  decodeState,
  encodePlayer,
  encodeSlots,
} from '../save/saveFormat';
import { decodeFlags, isFlagName } from '../story/flags';
import { type WorldOptions, decodeWorldOptions } from '../world/generation/worldOptions';
import { isPlayerKey } from './roomCode';
import { type DamageCause, isDamageCause } from '../health/health';

/** Position of a player's feet centre and where it looks. */
export interface NetPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

/**
 * A player as the others know it. `id` is given by the host; `slot` is the colour (0–3);
 * `look` the figure's look (1–8, Part D).
 */
export interface PlayerInfo {
  id: number;
  name: string;
  slot: number;
  look: number;
  host: boolean;
  pose: NetPose;
}

/**
 * A creature as the host sends it (Phase 9 part D2: compact rows). Each creature in a
 * guest's interest set has a short number `n` (0 to `CREATURE_NUMBERS − 1`) for that guest.
 * The **entry row** introduces it once, when it enters the set: its id, species and tier;
 * every later change is a **short row**. Feet in steps of `CREATURE_POS_UNIT`, yaw in 1/256 of a turn
 * (0–255), brain state (or a row state such as `CREATURE_ROW_HURT`).
 */
export type CreatureEntryRow = [
  n: number,
  id: number,
  species: number,
  tier: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  state: number,
];

/**
 * A later change of a creature the guest knows by its number (Phase 9 part E2: delta
 * rows). `n` below `CREATURE_NUMBERS`: a **delta row**, `x`, `y`, `z` the change against the
 * last position sent to this guest (within ± `CREATURE_DELTA_MAX`); yaw and state come
 * only when they changed (`CreatureDeltaRow`'s shorter forms). `n` plus
 * `CREATURE_NUMBERS`: an **absolute row**, `x`, `y`, `z` the feet as in an entry row.
 */
export type CreatureShortRow = [
  n: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  state: number,
];

/** A delta row whose state (5 fields), or state and yaw (4), did not change. */
export type CreatureDeltaRow =
  | [n: number, x: number, y: number, z: number, yaw: number]
  | [n: number, x: number, y: number, z: number];

/**
 * Polish 3: a short row (absolute or delta, with yaw and state) whose creature's health
 * changed since the last send to this guest (a hit by anyone, a give-up's heal): its health
 * after the state. A creature whose health did not change never carries it.
 */
export type CreatureHealthRow = [
  n: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  state: number,
  health: number,
];

/** Polish 3: the entry row of a wounded creature (health below its maximum). */
export type CreatureEntryHealthRow = [
  n: number,
  id: number,
  species: number,
  tier: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  state: number,
  health: number,
];

export type CreatureRow =
  | CreatureEntryRow
  | CreatureEntryHealthRow
  | CreatureShortRow
  | CreatureDeltaRow
  | CreatureHealthRow;

/**
 * Creature positions travel in steps of 1/20 block (5 cm; Phase 9 part D2, the plan's
 * traffic fallback): a row is shorter than in centimetres.
 */
export const CREATURE_POS_UNIT = 20;

/** Short numbers a guest may hold at once: every creature of a full sim, twice. */
export const CREATURE_NUMBERS = CREATURE_CAP * 2;

/**
 * The creatures of a guest's interest set that changed since the last send (Phase 9 part
 * A2), and the short numbers that left it (freed: the host reuses one only in a later
 * message). `tick` is the host sim's tick of the positions. An empty `gone` is left out
 * (Phase 9 part E2: traffic).
 */
export interface CreaturesMessage {
  t: 'creatures';
  tick: number;
  c: CreatureRow[];
  gone?: number[];
}

/** A yaw (radians) as 1/256 of a turn, 0–255. */
export function yawToByte(yaw: number): number {
  const turns = yaw / (Math.PI * 2);
  return (((Math.round(turns * 256) % 256) + 256) % 256) | 0;
}

/** The yaw (radians, −π…π) of 1/256 of a turn. */
export function byteToYaw(b: number): number {
  const a = (b / 256) * Math.PI * 2;
  return a > Math.PI ? a - Math.PI * 2 : a;
}

export type JoinReject = 'full' | 'build' | 'duplicate' | 'closed';
export type LeftReason = 'leave' | 'lost';

/** One chunk's edits in a snapshot part: chunk coordinates and pairs (index, id, …). */
export type SnapshotChunk = [cx: number, cz: number, pairs: number[]];

/**
 * One block state in a snapshot part (Phase 8 part B3a): chunk coordinates, block index,
 * kind and the filled slots as triples (slot, item, count, …), as in a chunk record.
 */
export type SnapshotState = [cx: number, cz: number, index: number, kind: string, slots: number[]];

/**
 * Changed slots of a chest (Phase 8 part B3a): triples (slot, item, count, …), count 0
 * (item 0) empties the slot; `gone` is a chest whose state was removed (broken).
 */
export type ChestMessage =
  | { t: 'chest'; x: number; y: number; z: number; slots: number[] }
  | { t: 'chest'; x: number; y: number; z: number; gone: true };

export interface RoomInfo {
  hostName: string;
  worldName: string;
  mode: GameMode;
  players: number;
  max: number;
}

export interface Welcome {
  t: 'welcome';
  id: number;
  slot: number;
  /** The guest's name as the room uses it (perhaps with a suffix). */
  name: string;
  worldName: string;
  seed: number;
  generatorVersion: number;
  /** The world options of generator 2, null for generator 1 (Phase 7 part A). */
  options: WorldOptions | null;
  mode: GameMode;
  checksum: number;
  time: number;
  frozen: boolean;
  /** The other players. */
  players: PlayerInfo[];
  record: PlayerRecord;
  pose: NetPose;
  /** Walking or flying at the start (a returning guest as it left; Part C). */
  moveMode: MoveMode;
  /** Number of snapshot parts that follow. */
  parts: number;
  /** The world's task book (Phase 8 part A2; empty in Creative). */
  progress: WorldProgress;
  /** The creatures near the guest's start (Phase 9 part A2). */
  creatures: CreatureRow[];
  /**
   * Story rooms a: the world's story (generator 5, then `options` is null), as the save
   * records it; null for every other world. The guest checks it against its own build.
   */
  story: StoryRef | null;
  /** Story rooms a: the world's flags, sorted and distinct (empty outside story worlds). */
  flags: string[];
}

/**
 * Story rooms a (decision 8): one settle's flag changes and the ids of the triggers whose
 * `say` every screen shows (the guest looks the text up in its own story).
 */
export interface FlagsMessage {
  t: 'flags';
  set: string[];
  clear: string[];
  said: string[];
}

/**
 * Story 3 H1: words for the one guest it is sent to: codes of `src/story/tells.ts`, shown by
 * its screen in its own language. Codes this build does not know are ignored.
 */
export interface TellMessage {
  t: 'tell';
  codes: string[];
}

/** A task the last change finished, and the name of the player whose action did it. */
export interface TaskDoneBy {
  task: number;
  by: string;
}

/**
 * A pose as relayed: with the player's id, whether it jumped there, flies, and holds break
 * on a block (Part D).
 */
export interface RelayedPose extends NetPose {
  id: number;
  tp: boolean;
  fly: boolean;
  busy: boolean;
  /** Polish 4a: the level of the light the player holds (0 = none); absent: unchanged. */
  held?: number;
}

export type GuestMessage =
  | { t: 'info' }
  /** `view`: the guest's render distance in chunks (the host's creatures, Phase 9A2). */
  | { t: 'hello'; build: string; key: string; name: string; look: number; view: number }
  | { t: 'action'; seq: number; action: Action }
  | ({ t: 'pose'; tp: boolean; fly: boolean; busy: boolean; held?: number } & NetPose)
  | { t: 'profile'; name: string; look: number }
  /** `rtt`: the guest's last round trip (Part E), shown on the host's debug overlay. */
  | { t: 'ping'; ts: number; rtt?: number }
  | { t: 'bye' };

export type ResultMessage =
  /** `death`: this guest's `hurt` killed it (Phase 9 part B2); its screen shows the overlay. */
  | {
      t: 'result';
      seq: number;
      ok: true;
      notices: Notice[];
      death?: { cause: DamageCause };
      /** A kill's drops did not all fit (Phase 9 part C2): "Inventory full". */
      lost?: true;
      /**
       * Polish 3: this guest's own accepted `hit`: the creature, the damage and its health
       * after the hit (0: a kill).
       */
      hit?: [creature: number, damage: number, health: number];
      /**
       * Story rooms a: an accepted `read` of a sign with a story entry: the variant the reader
       * sees (−1: "Nothing is written here."); left out for a sign without an entry.
       */
      sign?: number;
      /** Story 3 H1: with `sign`, a slate's second page: the index into `Story.newest`. */
      newest?: number;
      /** Camp 1b: an accepted `rest` that was refused (no rest started), and why. */
      rest?: RestRefusal;
      /** Story 3 A3: an accepted `travel`: the cell the guest stands in now. */
      travel?: [x: number, y: number, z: number];
    }
  | { t: 'result'; seq: number; ok: false; reason: RejectReason };

export type HostMessage =
  | ({ t: 'info' } & RoomInfo)
  | { t: 'reject'; reason: JoinReject }
  | Welcome
  | { t: 'snapshot'; part: number; chunks: SnapshotChunk[]; states: SnapshotState[] }
  | { t: 'ready' }
  | ResultMessage
  | { t: 'record'; record: PlayerRecord }
  /** The world's task book changed (Phase 8 part A2), with the tasks that change finished. */
  | { t: 'progress'; progress: WorldProgress; done: TaskDoneBy[] }
  | FlagsMessage
  | TellMessage
  | { t: 'blocks'; by: number; changes: number[] }
  | ChestMessage
  /** Who has a chest open (Phase 8 part B3a); `ids` empty: the chest was broken. */
  | { t: 'viewers'; x: number; y: number; z: number; ids: number[] }
  | { t: 'poses'; poses: RelayedPose[] }
  | CreaturesMessage
  | { t: 'joined'; id: number; name: string; slot: number; look: number }
  | { t: 'profile'; id: number; name: string; look: number }
  | { t: 'left'; id: number; reason: LeftReason }
  /**
   * A player of the room died (Phase 9 part B2): the room notice. `cause` is a string: a
   * cause of a newer build gives the generic text.
   */
  | { t: 'died'; id: number; cause: string }
  /**
   * Camp 1b: the players who rest at a campfire now (every change of the set), and `time`
   * when the rest skipped the night (the guests set their clock at once). Only the host sends it.
   */
  | { t: 'rest'; resting: number[]; time?: number }
  | { t: 'pong'; ts: number; time: number; frozen: boolean }
  | { t: 'bye' };

export type Decoded<T> = { ok: true; message: T } | { ok: false; error: string };

/**
 * A pose with its numbers cut to what a figure shows: millimetres and a tenth of a
 * milliradian. The relayed poses are most of a room's traffic (AC14.6).
 */
export function compactPose(p: NetPose): NetPose {
  return {
    x: Math.round(p.x * 1000) / 1000,
    y: Math.round(p.y * 1000) / 1000,
    z: Math.round(p.z * 1000) / 1000,
    yaw: Math.round(p.yaw * 10_000) / 10_000,
    pitch: Math.round(p.pitch * 10_000) / 10_000,
  };
}

/** Text of a message. Records travel in the save format's encoding. */
export function encodeMessage(message: GuestMessage | HostMessage): string {
  if (message.t === 'welcome') {
    return JSON.stringify({ ...message, record: encodePlayer(message.record) });
  }
  if (message.t === 'record')
    return JSON.stringify({ t: 'record', record: encodePlayer(message.record) });
  if (message.t === 'poses') {
    // Most of a room's traffic: flags that are false are left out (AC14.6).
    return JSON.stringify({
      t: 'poses',
      poses: message.poses.map(({ tp, fly, busy, held, ...rest }) => ({
        ...rest,
        ...(tp ? { tp } : {}),
        ...(fly ? { fly } : {}),
        ...(busy ? { busy } : {}),
        ...(held !== undefined ? { held } : {}),
      })),
    });
  }
  return JSON.stringify(message);
}

// --- field checks ----------------------------------------------------------------------

class Invalid extends Error {}

function fail(why: string): never {
  throw new Invalid(why);
}

type Fields = Record<string, unknown>;

function int(m: Fields, key: string, min: number, max: number): number {
  const v = m[key];
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) fail(key);
  return v;
}

/** Polish 4a: the held light level, left out when it did not change; anything outside 0–15 is refused. */
function heldLevel(m: Fields): { held?: number } {
  return m.held === undefined ? {} : { held: int(m, 'held', 0, LIGHT_MAX) };
}

/** A boolean that is false when left out. */
function flag(m: Fields, key: string): boolean {
  return m[key] === undefined ? false : bool(m, key);
}

function num(m: Fields, key: string, min: number, max: number): number {
  const v = m[key];
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) fail(key);
  return v;
}

function bool(m: Fields, key: string): boolean {
  const v = m[key];
  if (typeof v !== 'boolean') fail(key);
  return v;
}

function str(m: Fields, key: string, maxLength: number, minLength = 0): string {
  const v = m[key];
  if (typeof v !== 'string' || v.length > maxLength || v.length < minLength) fail(key);
  return v;
}

/** World options as the save validates them; null for generator 1. */
function worldOptions(value: unknown): WorldOptions | null {
  if (value === null) return null;
  const decoded = decodeWorldOptions(value);
  if (!decoded.ok) fail('options');
  return decoded.options;
}

function obj(value: unknown, what: string): Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(what);
  return value as Fields;
}

function arr(m: Fields, key: string, maxLength: number): unknown[] {
  const v = m[key];
  if (!Array.isArray(v) || v.length > maxLength) fail(key);
  return v;
}

function mode(m: Fields): GameMode {
  const found = GAME_MODES.find((g) => g === m.mode);
  if (!found) fail('mode');
  return found;
}

/** Names may carry a suffix (" (2)") on top of their 16 characters. */
const NAME_LENGTH = PLAYER_NAME_MAX + 8;
const BUILD_LENGTH = 40;
const ID_MAX = 0x7fffffff;
const TIME_MAX = 8.64e15;
/** The longest damage cause a `died` message may name (a newer build's too). */
const CAUSE_LENGTH = 32;
/** A round trip longer than a minute is no round trip. */
const RTT_MAX = 60_000;

/**
 * A pose: finite numbers. Whether it lies inside the world is the host's rule
 * (`validPose`), which drops a pose outside without counting it as a protocol error.
 */
function pose(m: Fields): NetPose {
  return {
    x: num(m, 'x', -1e12, 1e12),
    y: num(m, 'y', -1e12, 1e12),
    z: num(m, 'z', -1e12, 1e12),
    yaw: num(m, 'yaw', -1e6, 1e6),
    pitch: num(m, 'pitch', -1e6, 1e6),
  };
}

/** The host's bounds for poses; pitch is clamped rather than refused. */
export function validPose(p: NetPose): NetPose | null {
  if (Math.abs(p.x) > POSE_LIMIT_XZ || Math.abs(p.z) > POSE_LIMIT_XZ) return null;
  if (p.y < POSE_MIN_Y || p.y > POSE_MAX_Y) return null;
  return { ...p, pitch: Math.max(-MAX_PITCH, Math.min(MAX_PITCH, p.pitch)) };
}

function look(m: Fields): number {
  return int(m, 'look', 1, LOOK_COUNT);
}

function playerInfo(value: unknown): PlayerInfo {
  const m = obj(value, 'player');
  return {
    id: int(m, 'id', 0, ID_MAX),
    name: str(m, 'name', NAME_LENGTH, 1),
    slot: int(m, 'slot', 0, NET_MAX_PLAYERS - 1),
    look: look(m),
    host: bool(m, 'host'),
    pose: pose(obj(m.pose, 'pose')),
  };
}

function record(value: unknown): PlayerRecord {
  const decoded = decodePlayer(value);
  if (!decoded) fail('record');
  return decoded;
}

function progress(value: unknown): WorldProgress {
  const decoded = decodeProgress(value);
  if (!decoded) fail('progress');
  return decoded;
}

/** Notices of one result: a chest of 27 kinds, the chest and a torch on it, with room. */
const NOTICES_MAX = 32;

/** At most every task of a book (the save format's limit of a done list). */
const TASKS_MAX = 1024;

function parse(text: unknown): Fields {
  if (typeof text !== 'string') fail('not text');
  if (text.length > MAX_MESSAGE_BYTES) fail('too long');
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    fail('not JSON');
  }
  return obj(value, 'not an object');
}

function run<T>(decode: () => T): Decoded<T> {
  try {
    return { ok: true, message: decode() };
  } catch (error) {
    return { ok: false, error: error instanceof Invalid ? error.message : 'unreadable' };
  }
}

const REJECT_REASONS: readonly RejectReason[] = [
  'reach',
  'unbreakable',
  'occupied',
  'full',
  'early',
  'missing',
  'station',
  'support',
  'mode',
  'rate',
  'locked',
  'notEmpty',
  'gone',
  'healthy',
  'invalid',
  // Kit 1b's refusal, which a room's guest meets in a story world (Story rooms a).
  'protected',
  // Guide 1a: every hint level of the task is open.
  'done',
  // Trial 1c: more food than the story lets a player carry.
  'food',
  // Story 3 H5: a story's keepsake is never thrown away.
  'keepsake',
  'noRoad',
  'noStop',
  'danger',
  'noRoom',
];

/** A snapshot's state: the save format's checks, with chunk coordinates in front. */
function snapshotState(value: unknown): SnapshotState {
  if (!Array.isArray(value) || value.length !== 5) fail('state');
  const [cx, cz, index, kind, slots] = value as unknown[];
  const limit = COORD_LIMIT >> 4;
  const c = { cx, cz, index };
  const out: SnapshotState = [
    int(c, 'cx', -limit - 1, limit),
    int(c, 'cz', -limit - 1, limit),
    int(c, 'index', 0, CHUNK_VOLUME - 1),
    '',
    [],
  ];
  const state = decodeState(kind, slots);
  if (!state) fail('state');
  out[3] = state.kind;
  out[4] = encodeSlots(state);
  return out;
}

/** The changed slots of a `chest` message: each slot once, count 0 only with item 0. */
function chestSlots(m: Fields): number[] {
  const slots = arr(m, 'slots', CHEST_SLOTS * 3);
  if (slots.length % 3 !== 0) fail('slots');
  const out: number[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < slots.length; i += 3) {
    const t = { slot: slots[i], item: slots[i + 1], count: slots[i + 2] };
    const slot = int(t, 'slot', 0, CHEST_SLOTS - 1);
    const count = int(t, 'count', 0, STACK_SIZE);
    const item = int(t, 'item', count === 0 ? 0 : 1, count === 0 ? 0 : 0xffff);
    if (seen.has(slot)) fail('slots');
    seen.add(slot);
    out.push(slot, item, count);
  }
  return out;
}

/** Creature positions: integer steps of `CREATURE_POS_UNIT` inside the world. */
const CREATURE_POS_XZ = POSE_LIMIT_XZ * CREATURE_POS_UNIT;
const CREATURE_POS_Y_MIN = -100 * CREATURE_POS_UNIT;
const CREATURE_POS_Y_MAX = (WORLD_HEIGHT + 100) * CREATURE_POS_UNIT;
/**
 * The creature rows of a message: each an entry row (9 fields), an absolute row (6, its
 * number plus `CREATURE_NUMBERS`) or a delta row (4 to 6), its number below
 * `CREATURE_NUMBERS` and used once. A species this build does not know stays in (the guest
 * keeps its number and draws nothing), never an error.
 */
function creatureRows(m: Fields, key: string): CreatureRow[] {
  const rows = arr(m, key, CREATURE_NUMBERS);
  const out: CreatureRow[] = [];
  const seen = new Set<number>();
  for (const row of rows) {
    // 4–6 short, 7 short with health (Polish 3), 9 entry, 10 entry with health; never 8.
    if (!Array.isArray(row) || row.length < 4 || row.length > 10 || row.length === 8) {
      fail('creature');
    }
    const v = row as unknown[];
    const entry = v.length >= 9;
    const c = entry
      ? {
          n: v[0],
          id: v[1],
          species: v[2],
          tier: v[3],
          x: v[4],
          y: v[5],
          z: v[6],
          yaw: v[7],
          state: v[8],
        }
      : { n: v[0], x: v[1], y: v[2], z: v[3], yaw: v[4] ?? 0, state: v[5] ?? 0 };
    const withHealth = v.length === 7 || v.length === 10;
    const health = withHealth
      ? int({ health: v[v.length - 1] }, 'health', 0, CREATURE_HEALTH_LIMIT)
      : 0;
    const most = v.length === 6 || v.length === 7 ? CREATURE_NUMBERS * 2 - 1 : CREATURE_NUMBERS - 1;
    const n = int(c, 'n', 0, most);
    if (seen.has(n % CREATURE_NUMBERS)) fail('creature number');
    seen.add(n % CREATURE_NUMBERS);
    const yaw = int(c, 'yaw', 0, 255);
    const state = int(c, 'state', 0, 255);
    if (!entry && n < CREATURE_NUMBERS) {
      const dx = int(c, 'x', -CREATURE_DELTA_MAX, CREATURE_DELTA_MAX);
      const dy = int(c, 'y', -CREATURE_DELTA_MAX, CREATURE_DELTA_MAX);
      const dz = int(c, 'z', -CREATURE_DELTA_MAX, CREATURE_DELTA_MAX);
      if (v.length === 4) out.push([n, dx, dy, dz]);
      else if (v.length === 5) out.push([n, dx, dy, dz, yaw]);
      else if (v.length === 6) out.push([n, dx, dy, dz, yaw, state]);
      else out.push([n, dx, dy, dz, yaw, state, health]);
      continue;
    }
    const x = int(c, 'x', -CREATURE_POS_XZ, CREATURE_POS_XZ);
    const y = int(c, 'y', CREATURE_POS_Y_MIN, CREATURE_POS_Y_MAX);
    const z = int(c, 'z', -CREATURE_POS_XZ, CREATURE_POS_XZ);
    if (!entry) {
      // An absolute row has 6 or 7 fields; a short row of 4 or 5 is always a delta.
      if (v.length < 6) fail('creature');
      if (withHealth) out.push([n, x, y, z, yaw, state, health]);
      else out.push([n, x, y, z, yaw, state]);
      continue;
    }
    const id = int(c, 'id', 0, Number.MAX_SAFE_INTEGER);
    const species = int(c, 'species', 0, 0xffff);
    const tier = int(c, 'tier', 0, 255);
    if (withHealth) out.push([n, id, species, tier, x, y, z, yaw, state, health]);
    else out.push([n, id, species, tier, x, y, z, yaw, state]);
  }
  return out;
}

/** Whether a creature row is an entry row (it names the creature). */
export function isEntryRow(row: CreatureRow): row is CreatureEntryRow | CreatureEntryHealthRow {
  return row.length >= 9;
}

/** Whether a row is an absolute short row (its number plus `CREATURE_NUMBERS`). */
export function isAbsoluteRow(row: CreatureRow): boolean {
  return (row.length === 6 || row.length === 7) && row[0] >= CREATURE_NUMBERS;
}

/** Polish 3: the health a row carries (7 and 10 fields), or null. */
export function rowHealth(row: CreatureRow): number | null {
  if (row.length === 7) return row[6];
  if (row.length === 10) return row[9];
  return null;
}

/** The creature number a row names (an absolute row's without its marker). */
export function rowNumber(row: CreatureRow): number {
  return row[0] % CREATURE_NUMBERS;
}

/** Polish 3: a result's `hit`: [creature, damage, health], integers. */
function hitOf(value: unknown): [number, number, number] {
  if (!Array.isArray(value) || value.length !== 3) fail('hit');
  const v = value as unknown[];
  const h = { creature: v[0], damage: v[1], health: v[2] };
  return [
    int(h, 'creature', 0, Number.MAX_SAFE_INTEGER),
    int(h, 'damage', 0, CREATURE_HEALTH_LIMIT),
    int(h, 'health', 0, CREATURE_HEALTH_LIMIT),
  ];
}

/** Story 3 A3: a result's `travel`: the cell of the place, integers. */
function cellOf(value: unknown): [number, number, number] {
  if (!Array.isArray(value) || value.length !== 3) fail('travel');
  const v = value as unknown[];
  const c = { x: v[0], y: v[1], z: v[2] };
  return [
    int(c, 'x', -COORD_LIMIT, COORD_LIMIT),
    int(c, 'y', 0, WORLD_HEIGHT - 1),
    int(c, 'z', -COORD_LIMIT, COORD_LIMIT),
  ];
}

/** Story rooms a: a story as the save records it; the guest checks id and version itself. */
function storyRef(value: unknown): StoryRef | null {
  if (value === null || value === undefined) return null;
  const m = obj(value, 'story');
  const id = str(m, 'id', 24, 1);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) fail('story');
  const version = int(m, 'version', 1, 0xffff);
  const base = obj(m.base, 'story');
  const baseVersion = int(base, 'version', 2, 4) as 2 | 3 | 4;
  const options = worldOptions(base.options);
  if (!options) fail('story');
  return { id, version, base: { version: baseVersion, options } };
}

/** Story rooms a: distinct flag names, at most `FLAGS_MAX`. */
function flagList(m: Fields, key: string): string[] {
  const list = arr(m, key, FLAGS_MAX);
  if (!list.every(isFlagName) || new Set(list).size !== list.length) fail(key);
  return list as string[];
}

// --- decoders --------------------------------------------------------------------------

/** A message that a guest sent to the host. */
export function decodeGuestMessage(text: unknown): Decoded<GuestMessage> {
  return run<GuestMessage>(() => {
    const m = parse(text);
    switch (m.t) {
      case 'info':
        return { t: 'info' };
      case 'bye':
        return { t: 'bye' };
      case 'hello': {
        const key = m.key;
        if (!isPlayerKey(key)) fail('key');
        return {
          t: 'hello',
          build: str(m, 'build', BUILD_LENGTH, 1),
          key,
          name: str(m, 'name', 64),
          look: look(m),
          view:
            m.view === undefined
              ? RENDER_DISTANCE_MIN
              : int(m, 'view', RENDER_DISTANCE_MIN, RENDER_DISTANCE_MAX),
        };
      }
      case 'profile':
        return { t: 'profile', name: str(m, 'name', 64), look: look(m) };
      case 'action': {
        const action = decodeAction(m.action);
        if (!action.ok) fail(`action: ${action.error}`);
        return { t: 'action', seq: int(m, 'seq', 0, ID_MAX), action: action.action };
      }
      case 'pose':
        return {
          t: 'pose',
          ...pose(m),
          tp: bool(m, 'tp'),
          fly: bool(m, 'fly'),
          busy: bool(m, 'busy'),
          ...heldLevel(m),
        };
      case 'ping':
        return {
          t: 'ping',
          ts: num(m, 'ts', -TIME_MAX, TIME_MAX),
          ...(m.rtt === undefined ? {} : { rtt: num(m, 'rtt', 0, RTT_MAX) }),
        };
      default:
        return fail('unknown type');
    }
  });
}

/** A message that the host sent to a guest. */
export function decodeHostMessage(text: unknown): Decoded<HostMessage> {
  return run<HostMessage>(() => {
    const m = parse(text);
    switch (m.t) {
      case 'info':
        return {
          t: 'info',
          hostName: str(m, 'hostName', NAME_LENGTH, 1),
          worldName: str(m, 'worldName', WORLD_NAME_MAX, 1),
          mode: mode(m),
          players: int(m, 'players', 0, NET_MAX_PLAYERS),
          max: int(m, 'max', 1, NET_MAX_PLAYERS),
        };
      case 'reject': {
        const reason = (['full', 'build', 'duplicate', 'closed'] as const).find(
          (r) => r === m.reason,
        );
        if (!reason) fail('reason');
        return { t: 'reject', reason };
      }
      case 'welcome':
        return {
          t: 'welcome',
          id: int(m, 'id', 0, ID_MAX),
          slot: int(m, 'slot', 0, NET_MAX_PLAYERS - 1),
          name: str(m, 'name', NAME_LENGTH, 1),
          worldName: str(m, 'worldName', WORLD_NAME_MAX, 1),
          seed: int(m, 'seed', 0, 0xffffffff),
          generatorVersion: int(m, 'generatorVersion', 1, 0xffff),
          options: worldOptions(m.options),
          mode: mode(m),
          checksum: int(m, 'checksum', 0, 0xffffffff),
          time: num(m, 'time', 0, 1),
          frozen: bool(m, 'frozen'),
          players: arr(m, 'players', NET_MAX_PLAYERS).map(playerInfo),
          record: record(m.record),
          pose: pose(obj(m.pose, 'pose')),
          moveMode:
            m.moveMode === 'fly' ? 'fly' : m.moveMode === 'walk' ? 'walk' : fail('moveMode'),
          parts: int(m, 'parts', 0, ID_MAX),
          progress: progress(m.progress),
          creatures: m.creatures === undefined ? [] : creatureRows(m, 'creatures'),
          story: storyRef(m.story),
          flags: m.flags === undefined ? [] : (decodeFlags(m.flags) ?? fail('flags')),
        };
      case 'snapshot': {
        const chunks = arr(m, 'chunks', MAX_MESSAGE_BYTES).map((value): SnapshotChunk => {
          if (!Array.isArray(value) || value.length !== 3) fail('chunk');
          const [cx, cz, pairs] = value as unknown[];
          const c = { cx, cz };
          const limit = COORD_LIMIT >> 4;
          const out: SnapshotChunk = [
            int(c, 'cx', -limit - 1, limit),
            int(c, 'cz', -limit - 1, limit),
            [],
          ];
          if (!Array.isArray(pairs) || pairs.length % 2 !== 0) fail('pairs');
          for (let i = 0; i < pairs.length; i += 2) {
            const p = { index: pairs[i] as unknown, id: pairs[i + 1] as unknown };
            out[2].push(int(p, 'index', 0, CHUNK_VOLUME - 1), int(p, 'id', 0, 255));
          }
          return out;
        });
        const states = arr(m, 'states', MAX_MESSAGE_BYTES).map(snapshotState);
        return { t: 'snapshot', part: int(m, 'part', 0, ID_MAX), chunks, states };
      }
      case 'chest': {
        const x = int(m, 'x', -COORD_LIMIT, COORD_LIMIT);
        const y = int(m, 'y', 0, WORLD_HEIGHT - 1);
        const z = int(m, 'z', -COORD_LIMIT, COORD_LIMIT);
        if (m.gone !== undefined) {
          if (m.gone !== true || m.slots !== undefined) fail('gone');
          return { t: 'chest', x, y, z, gone: true };
        }
        return { t: 'chest', x, y, z, slots: chestSlots(m) };
      }
      case 'viewers': {
        const ids = arr(m, 'ids', NET_MAX_PLAYERS).map((id) => int({ id }, 'id', 0, ID_MAX));
        if (new Set(ids).size !== ids.length) fail('ids');
        return {
          t: 'viewers',
          x: int(m, 'x', -COORD_LIMIT, COORD_LIMIT),
          y: int(m, 'y', 0, WORLD_HEIGHT - 1),
          z: int(m, 'z', -COORD_LIMIT, COORD_LIMIT),
          ids,
        };
      }
      case 'ready':
        return { t: 'ready' };
      case 'result': {
        const seq = int(m, 'seq', 0, ID_MAX);
        if (bool(m, 'ok')) {
          // A broken chest reports one notice per item kind: up to its 27 slots and itself.
          const notices = arr(m, 'notices', NOTICES_MAX).map((value) => {
            const n = obj(value, 'notice');
            return { item: int(n, 'item', 1, 0xffff), count: int(n, 'count', 1, 0xffff) };
          });
          const lost = m.lost === undefined ? {} : bool(m, 'lost') ? { lost: true as const } : {};
          const hit = m.hit === undefined ? {} : { hit: hitOf(m.hit) };
          const sign = m.sign === undefined ? {} : { sign: int(m, 'sign', -1, SIGN_TEXTS_MAX - 1) };
          const newest =
            m.newest === undefined ? {} : { newest: int(m, 'newest', 0, STORY_NEWEST_MAX - 1) };
          const rest =
            m.rest === undefined ? {} : isRefusal(m.rest) ? { rest: m.rest } : fail('rest');
          const travel = m.travel === undefined ? {} : { travel: cellOf(m.travel) };
          if (m.death === undefined)
            return {
              t: 'result',
              seq,
              ok: true,
              notices,
              ...lost,
              ...hit,
              ...sign,
              ...newest,
              ...rest,
              ...travel,
            };
          const cause = obj(m.death, 'death').cause;
          if (!isDamageCause(cause)) fail('death');
          return {
            t: 'result',
            seq,
            ok: true,
            notices,
            death: { cause },
            ...lost,
            ...hit,
            ...sign,
            ...newest,
            ...rest,
            ...travel,
          };
        }
        const reason = REJECT_REASONS.find((r) => r === m.reason);
        if (!reason) fail('reason');
        return { t: 'result', seq, ok: false, reason };
      }
      case 'record':
        return { t: 'record', record: record(m.record) };
      case 'progress':
        return {
          t: 'progress',
          progress: progress(m.progress),
          done: arr(m, 'done', TASKS_MAX).map((value) => {
            const d = obj(value, 'done');
            return { task: int(d, 'task', 1, 0xffff), by: str(d, 'by', NAME_LENGTH, 1) };
          }),
        };
      case 'flags': {
        const set = flagList(m, 'set');
        const clear = flagList(m, 'clear');
        const said = arr(m, 'said', STORY_SAID_MAX);
        if (!said.every(isFlagName)) fail('said');
        // Nothing changed or said is no message; a flag is either set or cleared.
        const news = set.length + clear.length + said.length;
        if (news === 0 || set.some((f) => clear.includes(f))) fail('flags');
        return { t: 'flags', set, clear, said: said as string[] };
      }
      case 'tell': {
        const codes = arr(m, 'codes', TELL_CODES_MAX);
        if (codes.length === 0 || !codes.every(isFlagName)) fail('codes');
        return { t: 'tell', codes: codes as string[] };
      }
      case 'blocks': {
        const changes = arr(m, 'changes', MAX_MESSAGE_BYTES);
        if (changes.length % 4 !== 0 || changes.length === 0) fail('changes');
        const out: number[] = [];
        for (let i = 0; i < changes.length; i += 4) {
          const c = { x: changes[i], y: changes[i + 1], z: changes[i + 2], id: changes[i + 3] };
          out.push(
            int(c, 'x', -COORD_LIMIT, COORD_LIMIT),
            int(c, 'y', 0, WORLD_HEIGHT - 1),
            int(c, 'z', -COORD_LIMIT, COORD_LIMIT),
            int(c, 'id', 0, 255),
          );
        }
        return { t: 'blocks', by: int(m, 'by', 0, ID_MAX), changes: out };
      }
      case 'poses':
        return {
          t: 'poses',
          poses: arr(m, 'poses', NET_MAX_PLAYERS).map((value) => {
            const p = obj(value, 'pose');
            return {
              id: int(p, 'id', 0, ID_MAX),
              ...pose(p),
              tp: flag(p, 'tp'),
              fly: flag(p, 'fly'),
              busy: flag(p, 'busy'),
              ...heldLevel(p),
            };
          }),
        };
      case 'creatures': {
        const message: CreaturesMessage = {
          t: 'creatures',
          tick: int(m, 'tick', 0, Number.MAX_SAFE_INTEGER),
          c: creatureRows(m, 'c'),
        };
        if (m.gone === undefined) return message;
        const gone = arr(m, 'gone', CREATURE_NUMBERS).map((n) =>
          int({ n }, 'n', 0, CREATURE_NUMBERS - 1),
        );
        if (gone.length === 0 || new Set(gone).size !== gone.length) fail('gone');
        return { ...message, gone };
      }
      case 'joined':
        return {
          t: 'joined',
          id: int(m, 'id', 0, ID_MAX),
          name: str(m, 'name', NAME_LENGTH, 1),
          slot: int(m, 'slot', 0, NET_MAX_PLAYERS - 1),
          look: look(m),
        };
      case 'profile':
        return {
          t: 'profile',
          id: int(m, 'id', 0, ID_MAX),
          name: str(m, 'name', NAME_LENGTH, 1),
          look: look(m),
        };
      case 'left': {
        const reason = (['leave', 'lost'] as const).find((r) => r === m.reason);
        if (!reason) fail('reason');
        return { t: 'left', id: int(m, 'id', 0, ID_MAX), reason };
      }
      case 'died':
        return { t: 'died', id: int(m, 'id', 0, ID_MAX), cause: str(m, 'cause', CAUSE_LENGTH, 1) };
      case 'rest': {
        const resting = arr(m, 'resting', NET_MAX_PLAYERS).map((n) => int({ n }, 'n', 0, ID_MAX));
        if (new Set(resting).size !== resting.length) fail('resting');
        if (m.time === undefined) return { t: 'rest', resting };
        // A skip ends every rest.
        if (resting.length > 0) fail('resting');
        const time = num(m, 'time', 0, 1);
        if (time >= 1) fail('time');
        return { t: 'rest', resting, time };
      }
      case 'pong':
        return {
          t: 'pong',
          ts: num(m, 'ts', -TIME_MAX, TIME_MAX),
          time: num(m, 'time', 0, 1),
          frozen: bool(m, 'frozen'),
        };
      case 'bye':
        return { t: 'bye' };
      default:
        return fail('unknown type');
    }
  });
}
