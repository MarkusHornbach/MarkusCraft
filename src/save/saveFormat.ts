// Save format: a world as plain records (one for the world, one per edited chunk).
// Encoding and decoding are pure; decoding validates every field and never throws.
import { COORD_LIMIT } from '../actions/actions';
import {
  GAME_MODES,
  type GameMode,
  type ItemStack,
  type PlayerRecord,
  TRACK_AUTO,
  TRACK_HIDDEN,
} from '../actions/playerRecord';
import {
  BOOK_VERSION,
  HEALTH_CAP,
  HEALTH_MAX,
  CHEST_SLOTS,
  CHUNK_VOLUME,
  DEFAULT_WORLD_NAME,
  GUESTS_MAX,
  HOTBAR_SLOTS,
  INVENTORY_SLOTS,
  MAX_PITCH,
  SAVE_FORMAT_VERSION,
  STACK_SIZE,
  WORLD_HEIGHT,
  WORLD_NAME_MAX,
} from '../game/config';
import type { MoveMode } from '../player/player';
import { upgradeBook } from '../progress/book';
import { decodeFlags } from '../story/flags';
import { storyById } from '../story/story';
import { EMPTY_PROGRESS, type TaskCount, type WorldProgress } from '../progress/progress';
import {
  type BlockState,
  type StateKind,
  type StateStack,
  type WorldStates,
  STATE_KINDS,
} from '../world/blockState';
import { chunkKey } from '../world/chunk';
import {
  type BaseGen,
  type WorldGen,
  type WorldOptions,
  decodeWorldOptions,
  isKnownGeneratorVersion,
  worldGenOf,
} from '../world/generation/worldOptions';

export interface SavedPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

/**
 * A player who played in this world as a guest (format version 2): kept by the host so
 * that the player finds its items and its place again. `key` is the guest's player key.
 */
export interface GuestEntry {
  key: string;
  name: string;
  record: PlayerRecord;
  pose: SavedPose;
  moveMode: MoveMode;
  /** Wall-clock time (milliseconds since 1970) the host last heard of the guest. */
  lastSeenMs: number;
}

/** Everything about a world except its edited blocks. */
export interface WorldMeta {
  id: string;
  name: string;
  seed: number;
  mode: GameMode;
  generatorVersion: number;
  /** The world options of generator 2; null for generator 1 (format 3). */
  options: WorldOptions | null;
  formatVersion: number;
  /** Wall-clock times (milliseconds since 1970) of creation and of the last save. */
  createdMs: number;
  playedMs: number;
  /** Time of day, 0..1. */
  time: number;
  pose: SavedPose;
  moveMode: MoveMode;
  player: PlayerRecord;
  /** Guests of the world, at most `GUESTS_MAX` (empty for worlds never opened to others). */
  guests: GuestEntry[];
  /** The task book (format 4); empty in Creative and for older formats. */
  progress: WorldProgress;
  /**
   * The version of the task book (format 6, `progress.book`); `BOOK_VERSION` once decoded.
   * Always 1 for story worlds (their book is the story's, never upgraded).
   */
  book: number;
  /**
   * The story of a story world (format 8, generator 5); null for every other world. Decoded
   * metas always carry it; a meta built in code may leave it out (no story).
   */
  story?: StoryRef | null;
  /**
   * The world's flags (format 8): sorted, distinct; empty outside story and lab worlds.
   * Decoded metas always carry them; a meta built in code may leave them out (none).
   */
  flags?: string[];
}

/** What a story world stores of its story (format 8, plan 6.9): id, version, base. */
export interface StoryRef {
  id: string;
  version: number;
  base: BaseGen;
}

/** The generator of a decoded world. Decoding guarantees that version and options fit. */
export function metaGen(meta: WorldMeta): WorldGen {
  if (meta.story) return { version: 5, story: meta.story.id, base: meta.story.base };
  const gen = worldGenOf(meta.generatorVersion, meta.options);
  if (!gen) throw new Error(`World ${meta.id} has an unknown generator`);
  return gen;
}

/** Edits of all chunks of a world: chunk key → (block index → block id), as in `World`. */
export type WorldEdits = Map<string, Map<number, number>>;

/**
 * Stored form of one block state (format 6): block index, kind, and the filled slots as
 * triples (slot, item, count, …).
 */
export type StoredState = [index: number, kind: string, slots: number[]];

/**
 * Stored form of one chunk's edits and block states. `edits` holds pairs: block index,
 * block id, … `states` is left out when the chunk has none (and in records of format 1–5).
 */
export interface ChunkRecord {
  /** Primary key: world id and chunk coordinates. */
  key: string;
  worldId: string;
  cx: number;
  cz: number;
  edits: number[];
  states?: StoredState[];
}

export type DecodeError = 'damaged' | 'newer';
export type Decoded<T> = { ok: true; value: T } | { ok: false; error: DecodeError };

const damaged: Decoded<never> = { ok: false, error: 'damaged' };

// --- names, seeds, ids -------------------------------------------------------------

/**
 * A world name as it is stored: control characters removed, trimmed, cut to 24
 * characters; the fallback if nothing is left.
 */
export function normalizeName(text: string, fallback: string = DEFAULT_WORLD_NAME): string {
  const clean = Array.from(text.replace(/\p{Cc}/gu, '').trim())
    .slice(0, WORLD_NAME_MAX)
    .join('')
    .trim();
  return clean.length > 0 ? clean : fallback;
}

/** "My world", then "My world 2", "My world 3", …: the first name not taken yet. */
export function nextWorldName(taken: readonly string[], base: string = DEFAULT_WORLD_NAME): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) {
    const name = `${base} ${n}`;
    if (!used.has(name)) return name;
  }
}

/**
 * The seed a player typed: digits are used as the number, any other text is hashed
 * (32-bit FNV-1a over its characters), and empty text gives null (the caller draws a
 * random seed). The same text always gives the same seed.
 */
export function seedFromText(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed.length === 0) return null;
  // Seeds are unsigned 32-bit integers; larger numbers wrap.
  if (/^-?\d{1,15}$/.test(trimmed)) return Number(trimmed) >>> 0;
  let hash = 0x811c9dc5;
  for (let i = 0; i < trimmed.length; i++) {
    hash ^= trimmed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export function isWorldId(value: unknown): value is string {
  return typeof value === 'string' && ID_PATTERN.test(value);
}

/** A world id from two random 32-bit numbers and the creation time (given by the shell). */
export function makeWorldId(nowMs: number, randomA: number, randomB: number): string {
  const part = (n: number): string => (n >>> 0).toString(36);
  return `w${Math.floor(nowMs).toString(36)}-${part(randomA)}${part(randomB)}`;
}

export function chunkRecordKey(worldId: string, cx: number, cz: number): string {
  return `${worldId}|${chunkKey(cx, cz)}`;
}

// --- field checks ------------------------------------------------------------------

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isInt(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function isFiniteIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

const TIME_LIMIT = 8.64e15; // the range of JavaScript dates

/** Limits of the progress fields (plan 5.6). */
const XP_LIMIT = 1_000_000_000;
const FOUND_MAX = 256;
const CRAFTED_MAX = 1024;
const TASKS_MAX = 1024;
const TASK_COUNT_LIMIT = 1_000_000;

/** A list of distinct ids 1–65535, at most `max` long; null if it does not check out. */
function decodeIds(value: unknown, max: number): number[] | null {
  if (!Array.isArray(value) || value.length > max) return null;
  const ids: number[] = [];
  const seen = new Set<number>();
  for (const id of value as unknown[]) {
    if (!isInt(id, 1, 0xffff) || seen.has(id)) return null;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

/**
 * Reads a world's task book (format 4); null if it does not check out. Unknown task ids
 * load (the engine ignores them).
 */
export function decodeProgress(value: unknown): WorldProgress | null {
  if (!isObject(value)) return null;
  const done = decodeIds(value.done, TASKS_MAX);
  if (!done || !Array.isArray(value.counts) || value.counts.length > TASKS_MAX) return null;
  const counts: TaskCount[] = [];
  const seen = new Set<number>();
  for (const entry of value.counts as unknown[]) {
    if (!isObject(entry)) return null;
    if (!isInt(entry.task, 1, 0xffff) || !isInt(entry.count, 1, TASK_COUNT_LIMIT)) return null;
    if (seen.has(entry.task)) return null;
    seen.add(entry.task);
    counts.push({ task: entry.task, count: entry.count });
  }
  return { done, counts };
}

export function encodeProgress(progress: WorldProgress): Record<string, unknown> {
  return {
    done: [...progress.done],
    counts: progress.counts.map((c) => ({ task: c.task, count: c.count })),
  };
}

/**
 * Reads a player record (save files and network messages); null if it does not check out.
 * `format`: the save format the record was written in. Formats 1–3 had no progress fields
 * (the record starts at 0 XP), format 4 had no `track` (it starts at 0, automatic), formats
 * 1–6 had no `health` (full, Phase 9 part B), formats 1–8 no `respawn` (null).
 */
export function decodePlayer(
  value: unknown,
  format: number = SAVE_FORMAT_VERSION,
): PlayerRecord | null {
  if (!isObject(value)) return null;
  if (!Array.isArray(value.slots) || value.slots.length !== INVENTORY_SLOTS) return null;
  const slots: (ItemStack | null)[] = [];
  for (const slot of value.slots as unknown[]) {
    if (slot === null) {
      slots.push(null);
      continue;
    }
    if (!isObject(slot)) return null;
    if (!isInt(slot.item, 1, 0xffff) || !isInt(slot.count, 1, STACK_SIZE)) return null;
    slots.push({ item: slot.item, count: slot.count });
  }
  if (!isInt(value.selectedSlot, 0, HOTBAR_SLOTS - 1)) return null;
  let breaking: PlayerRecord['breaking'] = null;
  if (value.breaking !== null) {
    const b = value.breaking;
    if (!isObject(b)) return null;
    if (!isInt(b.x, -COORD_LIMIT, COORD_LIMIT) || !isInt(b.z, -COORD_LIMIT, COORD_LIMIT))
      return null;
    if (!isInt(b.y, 0, WORLD_HEIGHT - 1) || !isFiniteIn(b.startMs, 0, TIME_LIMIT)) return null;
    breaking = { x: b.x, y: b.y, z: b.z, startMs: b.startMs };
  }
  const record = { slots, selectedSlot: value.selectedSlot, breaking };
  // Formats 1–6 knew no health, so a loaded player is full.
  const health = format < 7 ? HEALTH_MAX : value.health;
  // Format 10 (Trial 1c): a story may count full health by level, up to `HEALTH_CAP`.
  if (!isInt(health, 1, format < 10 ? HEALTH_MAX : HEALTH_CAP)) return null;
  // Formats 1–8 knew no respawn point (Camp 1b); format 9 stores null or a cell.
  let respawn: PlayerRecord['respawn'] = null;
  if (format >= 9) {
    if (value.respawn !== null) {
      const r = value.respawn;
      if (!Array.isArray(r) || r.length !== 3) return null;
      const [rx, ry, rz] = r as unknown[];
      if (!isInt(rx, -COORD_LIMIT, COORD_LIMIT) || !isInt(rz, -COORD_LIMIT, COORD_LIMIT)) {
        return null;
      }
      if (!isInt(ry, 0, WORLD_HEIGHT - 1)) return null;
      respawn = [rx, ry, rz];
    }
  }
  if (format < 4) {
    return { ...record, xp: 0, found: [], crafted: [], track: TRACK_AUTO, health, respawn };
  }
  if (!isInt(value.xp, 0, XP_LIMIT)) return null;
  const found = decodeIds(value.found, FOUND_MAX);
  const crafted = decodeIds(value.crafted, CRAFTED_MAX);
  if (!found || !crafted) return null;
  const progress = { xp: value.xp, found, crafted };
  if (format < 5) return { ...record, ...progress, track: TRACK_AUTO, health, respawn };
  // An unknown task id loads: the tracker treats it as a chosen task that is gone.
  if (!isInt(value.track, TRACK_HIDDEN, 0xffff)) return null;
  return { ...record, ...progress, track: value.track, health, respawn };
}

// --- world record ------------------------------------------------------------------

/** The plain record of a world, as it is stored. A copy: nothing is shared with `meta`. */
export function encodeMeta(meta: WorldMeta): Record<string, unknown> {
  return {
    id: meta.id,
    name: meta.name,
    seed: meta.seed,
    mode: meta.mode,
    generatorVersion: meta.generatorVersion,
    // Stored only for generator 2: a generator 1 record has no `options` field.
    ...(meta.options
      ? { options: { terrain: meta.options.terrain, trees: meta.options.trees } }
      : {}),
    formatVersion: meta.formatVersion,
    createdMs: meta.createdMs,
    playedMs: meta.playedMs,
    time: meta.time,
    pose: { ...meta.pose },
    moveMode: meta.moveMode,
    player: encodePlayer(meta.player),
    guests: limitGuests(meta.guests).map(encodeGuest),
    progress: { ...encodeProgress(meta.progress), book: meta.book },
    story: meta.story
      ? {
          id: meta.story.id,
          version: meta.story.version,
          base: {
            version: meta.story.base.version,
            options: {
              terrain: meta.story.base.options.terrain,
              trees: meta.story.base.options.trees,
            },
          },
        }
      : null,
    flags: [...(meta.flags ?? [])],
  };
}

/**
 * Reads a stored story (format 8); `newer` for a story this build does not know, `damaged` for
 * anything malformed. Story 3 A5: a version above this build's opens, the player's way back to an
 * older build (`carriedOn`); the generator belongs to the record, not to the version.
 */
function decodeStory(value: unknown): StoryRef | DecodeError {
  if (!isObject(value)) return 'damaged';
  const { id, version, base } = value;
  if (typeof id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || id.length > 24) {
    return 'damaged';
  }
  if (!isInt(version, 1, 0xffff)) return 'damaged';
  if (!isObject(base) || !isInt(base.version, 2, 4)) return 'damaged';
  const options = decodeWorldOptions(base.options);
  if (!options.ok) return options.error;
  if (!storyById(id)) return 'newer';
  return { id, version, base: { version: base.version as 2 | 3 | 4, options: options.options } };
}

function encodeGuest(guest: GuestEntry): Record<string, unknown> {
  return {
    key: guest.key,
    name: guest.name,
    record: encodePlayer(guest.record),
    pose: { ...guest.pose },
    moveMode: guest.moveMode,
    lastSeenMs: guest.lastSeenMs,
  };
}

/** The newest `GUESTS_MAX` guests, one per key, newest first. */
export function limitGuests(guests: readonly GuestEntry[]): GuestEntry[] {
  const byKey = new Map<string, GuestEntry>();
  for (const guest of guests) {
    const known = byKey.get(guest.key);
    if (!known || known.lastSeenMs < guest.lastSeenMs) byKey.set(guest.key, guest);
  }
  return [...byKey.values()].sort((a, b) => b.lastSeenMs - a.lastSeenMs).slice(0, GUESTS_MAX);
}

/** The plain form of a player record, as stored and as sent over the network. */
export function encodePlayer(player: PlayerRecord): Record<string, unknown> {
  return {
    slots: player.slots.map((slot) => (slot ? { item: slot.item, count: slot.count } : null)),
    selectedSlot: player.selectedSlot,
    breaking: player.breaking ? { ...player.breaking } : null,
    xp: player.xp,
    found: [...player.found],
    crafted: [...player.crafted],
    track: player.track,
    health: player.health,
    respawn: player.respawn ? [...player.respawn] : null,
  };
}

/**
 * Reads a stored world record. `newer` means it was saved by a later version of the game
 * and must not be opened; `damaged` covers everything else that does not check out.
 */
export function decodeMeta(value: unknown): Decoded<WorldMeta> {
  try {
    if (!isObject(value)) return damaged;
    if (!isWorldId(value.id)) return damaged;
    if (!isInt(value.formatVersion, 1, 0xffff)) return damaged;
    if (value.formatVersion > SAVE_FORMAT_VERSION) return { ok: false, error: 'newer' };
    if (!isInt(value.generatorVersion, 1, 0xffff)) return damaged;
    if (!isKnownGeneratorVersion(value.generatorVersion)) return { ok: false, error: 'newer' };
    // Formats 1 and 2 knew generator 1 only and stored no options. From format 3 the
    // options are there for generator 2 and absent for generator 1.
    let options: WorldOptions | null = null;
    // Format 8 (Kit 1a): generator 5 has a story and no options, every other none.
    let story: StoryRef | null = null;
    if (value.formatVersion >= 8) {
      if (value.generatorVersion === 5) {
        const decoded = decodeStory(value.story);
        if (typeof decoded === 'string') return { ok: false, error: decoded };
        story = decoded;
      } else if (value.story !== null) {
        return damaged;
      }
    } else if (value.generatorVersion === 5) {
      return damaged;
    }
    if (value.formatVersion < 3) {
      if (value.generatorVersion !== 1 || 'options' in value) return damaged;
    } else if (value.generatorVersion === 5) {
      if ('options' in value) return damaged;
    } else if (value.generatorVersion === 1) {
      if ('options' in value) return damaged;
    } else {
      const decoded = decodeWorldOptions(value.options);
      if (!decoded.ok) return { ok: false, error: decoded.error };
      options = decoded.options;
    }
    if (!story && worldGenOf(value.generatorVersion, options) === null) return damaged;
    let flags: string[] = [];
    if (value.formatVersion >= 8) {
      const decoded = decodeFlags(value.flags);
      if (!decoded) return damaged;
      flags = decoded;
    }
    if (typeof value.name !== 'string') return damaged;
    // A stored name is already normal; anything else was not written by the game.
    if (value.name.length === 0 || normalizeName(value.name, '') !== value.name) return damaged;
    if (!isInt(value.seed, 0, 0xffffffff)) return damaged;
    const mode = GAME_MODES.find((m) => m === value.mode);
    if (!mode) return damaged;
    if (!isFiniteIn(value.createdMs, 0, TIME_LIMIT)) return damaged;
    if (!isFiniteIn(value.playedMs, 0, TIME_LIMIT)) return damaged;
    if (!isFiniteIn(value.time, 0, 1) || value.time === 1) return damaged;
    const pose = decodePose(value.pose);
    if (!pose) return damaged;
    if (value.moveMode !== 'walk' && value.moveMode !== 'fly') return damaged;
    // Formats 1–3 knew no progress: an old Gathering world opens with a fresh book.
    const legacy = value.formatVersion < 4;
    const player = decodePlayer(value.player, value.formatVersion);
    if (!player) return damaged;
    let progress: WorldProgress = EMPTY_PROGRESS;
    if (!legacy) {
      const decoded = decodeProgress(value.progress);
      if (!decoded) return damaged;
      progress = decoded;
    }
    // Format 6 stores the book's version; older formats had book 1.
    let book = 1;
    if (value.formatVersion >= 6) {
      const stored = isObject(value.progress) ? value.progress.book : undefined;
      if (!isInt(stored, 1, 0xffff)) return damaged;
      if (stored > BOOK_VERSION) return { ok: false, error: 'newer' };
      book = stored;
    }
    // An older book is brought up to this build's (a task added to a finished chapter); a
    // story world's book is its story's and is never upgraded (plan 6.7).
    const upgraded = story ? { progress, book: 1 } : upgradeBook(progress, book);
    // Version 1 knew no guests. A guest entry that does not check out is dropped: it
    // never makes the world itself damaged.
    let guests: GuestEntry[] = [];
    if (value.formatVersion >= 2) {
      if (!Array.isArray(value.guests)) return damaged;
      const format = value.formatVersion;
      guests = limitGuests(
        (value.guests as unknown[])
          .map((guest) => decodeGuest(guest, format))
          .filter((guest): guest is GuestEntry => guest !== null),
      );
    }
    return {
      ok: true,
      value: {
        id: value.id,
        name: value.name,
        seed: value.seed,
        mode,
        generatorVersion: value.generatorVersion,
        options,
        // Read records are migrated: saving them again writes the current version.
        formatVersion: SAVE_FORMAT_VERSION,
        createdMs: value.createdMs,
        playedMs: value.playedMs,
        time: value.time,
        pose,
        moveMode: value.moveMode,
        player,
        guests,
        progress: upgraded.progress,
        book: upgraded.book,
        story,
        flags,
      },
    };
  } catch {
    return damaged;
  }
}

function decodePose(value: unknown): SavedPose | null {
  if (!isObject(value)) return null;
  const { x, y, z, yaw, pitch } = value;
  if (!isFiniteIn(x, -COORD_LIMIT, COORD_LIMIT)) return null;
  if (!isFiniteIn(z, -COORD_LIMIT, COORD_LIMIT)) return null;
  if (!isFiniteIn(y, -1000, 100000)) return null;
  if (!isFiniteIn(yaw, -Math.PI, Math.PI)) return null;
  if (!isFiniteIn(pitch, -MAX_PITCH, MAX_PITCH)) return null;
  return { x, y, z, yaw, pitch };
}

const PLAYER_KEY_PATTERN = /^[0-9a-f]{32}$/;
const GUEST_NAME_MAX = 64;

function decodeGuest(value: unknown, format: number): GuestEntry | null {
  if (!isObject(value)) return null;
  if (typeof value.key !== 'string' || !PLAYER_KEY_PATTERN.test(value.key)) return null;
  if (typeof value.name !== 'string' || value.name.length > GUEST_NAME_MAX) return null;
  const record = decodePlayer(value.record, format);
  const pose = decodePose(value.pose);
  if (!record || !pose) return null;
  if (value.moveMode !== 'walk' && value.moveMode !== 'fly') return null;
  if (!isFiniteIn(value.lastSeenMs, 0, TIME_LIMIT)) return null;
  return {
    key: value.key,
    name: value.name,
    record,
    pose,
    moveMode: value.moveMode,
    lastSeenMs: value.lastSeenMs,
  };
}

// --- chunk records -----------------------------------------------------------------

/** The filled slots of a state as triples: slot, item, count, … */
export function encodeSlots(state: BlockState): number[] {
  const out: number[] = [];
  state.slots.forEach((stack, slot) => {
    if (stack) out.push(slot, stack.item, stack.count);
  });
  return out;
}

/** The stored states of one chunk, by block index. */
export function encodeStates(states: ReadonlyMap<number, BlockState>): StoredState[] {
  const out: StoredState[] = [];
  for (const [index, state] of states) out.push([index, state.kind, encodeSlots(state)]);
  return out;
}

/** Slots per kind of state (the format's limits). */
const SLOTS_OF_KIND: Record<StateKind, number> = { chest: CHEST_SLOTS };

/**
 * A state from its stored kind and slot triples; null if it does not check out: a kind
 * the format does not know, a slot out of range or listed twice, an item id outside
 * 1–65 535, a count outside 1–`STACK_SIZE`. Unknown item ids load ("Unknown item").
 */
export function decodeState(kind: unknown, slots: unknown): BlockState | null {
  const known = STATE_KINDS.find((k) => k === kind);
  if (!known || !Array.isArray(slots) || slots.length % 3 !== 0) return null;
  const size = SLOTS_OF_KIND[known];
  if (slots.length > size * 3) return null;
  const out = new Array<StateStack | null>(size).fill(null);
  for (let i = 0; i < slots.length; i += 3) {
    const slot: unknown = slots[i];
    const item: unknown = slots[i + 1];
    const count: unknown = slots[i + 2];
    if (!isInt(slot, 0, size - 1) || out[slot] !== null) return null;
    if (!isInt(item, 1, 0xffff) || !isInt(count, 1, STACK_SIZE)) return null;
    out[slot] = { item, count };
  }
  return { kind: known, slots: out };
}

export function encodeChunk(
  worldId: string,
  cx: number,
  cz: number,
  edits: ReadonlyMap<number, number>,
  states?: ReadonlyMap<number, BlockState>,
): ChunkRecord {
  const pairs = new Array<number>(edits.size * 2);
  let i = 0;
  for (const [index, id] of edits) {
    pairs[i++] = index;
    pairs[i++] = id;
  }
  const record: ChunkRecord = {
    key: chunkRecordKey(worldId, cx, cz),
    worldId,
    cx,
    cz,
    edits: pairs,
  };
  if (states && states.size > 0) record.states = encodeStates(states);
  return record;
}

export interface DecodedChunk {
  worldId: string;
  cx: number;
  cz: number;
  edits: Map<number, number>;
  states: Map<number, BlockState>;
}

/** The states of a chunk record; null if one does not check out. Absent means none. */
function decodeStates(value: unknown): Map<number, BlockState> | null {
  const states = new Map<number, BlockState>();
  if (value === undefined) return states;
  if (!Array.isArray(value) || value.length > CHUNK_VOLUME) return null;
  for (const entry of value as unknown[]) {
    if (!Array.isArray(entry) || entry.length !== 3) return null;
    const [index, kind, slots] = entry as unknown[];
    if (!isInt(index, 0, CHUNK_VOLUME - 1) || states.has(index)) return null;
    const state = decodeState(kind, slots);
    if (!state) return null;
    states.set(index, state);
  }
  return states;
}

const CHUNK_COORD_LIMIT = COORD_LIMIT >> 4;

export function decodeChunk(value: unknown): Decoded<DecodedChunk> {
  try {
    if (!isObject(value)) return damaged;
    if (!isWorldId(value.worldId)) return damaged;
    if (!isInt(value.cx, -CHUNK_COORD_LIMIT - 1, CHUNK_COORD_LIMIT)) return damaged;
    if (!isInt(value.cz, -CHUNK_COORD_LIMIT - 1, CHUNK_COORD_LIMIT)) return damaged;
    if (value.key !== chunkRecordKey(value.worldId, value.cx, value.cz)) return damaged;
    const pairs = value.edits;
    if (!Array.isArray(pairs) || pairs.length % 2 !== 0) return damaged;
    if (pairs.length > CHUNK_VOLUME * 2) return damaged;
    const edits = new Map<number, number>();
    for (let i = 0; i < pairs.length; i += 2) {
      const index: unknown = pairs[i];
      const id: unknown = pairs[i + 1];
      if (!isInt(index, 0, CHUNK_VOLUME - 1) || !isInt(id, 0, 255)) return damaged;
      edits.set(index, id);
    }
    // A block index listed twice was not written by the game.
    if (edits.size * 2 !== pairs.length) return damaged;
    // States may come without edits (a generated chest that was used, a later part).
    const states = decodeStates(value.states);
    if (!states) return damaged;
    return {
      ok: true,
      value: { worldId: value.worldId, cx: value.cx, cz: value.cz, edits, states },
    };
  } catch {
    return damaged;
  }
}

// --- whole worlds ------------------------------------------------------------------

/**
 * Chunk records for the given chunks of `edits` and `states` (all chunks with either if
 * `keys` is omitted).
 */
export function encodeChunks(
  worldId: string,
  edits: WorldEdits,
  keys?: Iterable<string>,
  states: WorldStates = new Map(),
): ChunkRecord[] {
  const records: ChunkRecord[] = [];
  for (const key of keys ?? new Set([...edits.keys(), ...states.keys()])) {
    const chunk = edits.get(key);
    const chunkStates = states.get(key);
    // A chunk named on purpose is written even when empty: no stale state may survive.
    if (!chunk && !chunkStates && !keys) continue;
    const [cx, cz] = key.split(',').map(Number);
    records.push(encodeChunk(worldId, cx, cz, chunk ?? new Map(), chunkStates));
  }
  return records;
}

export interface LoadedWorld {
  meta: WorldMeta;
  edits: WorldEdits;
  /** Block states (format 6); empty for older worlds. */
  states: WorldStates;
}

/** Puts a stored world back together; one bad chunk record makes the world damaged. */
export function decodeWorld(meta: unknown, chunks: readonly unknown[]): Decoded<LoadedWorld> {
  const decodedMeta = decodeMeta(meta);
  if (!decodedMeta.ok) return decodedMeta;
  const edits: WorldEdits = new Map();
  const states: WorldStates = new Map();
  for (const record of chunks) {
    const chunk = decodeChunk(record);
    if (!chunk.ok) return chunk;
    if (chunk.value.worldId !== decodedMeta.value.id) return damaged;
    const key = chunkKey(chunk.value.cx, chunk.value.cz);
    if (chunk.value.edits.size > 0) edits.set(key, chunk.value.edits);
    if (chunk.value.states.size > 0) states.set(key, chunk.value.states);
  }
  return { ok: true, value: { meta: decodedMeta.value, edits, states } };
}

/** One line of the world list. Worlds that cannot be opened are still listed. */
export type WorldListEntry =
  | { status: 'ok'; id: string; meta: WorldMeta }
  | { status: DecodeError; id: string; name: string | null };

/** The world list from the stored world records: playable worlds first, newest first. */
export function listEntries(records: readonly unknown[], ids: readonly string[]): WorldListEntry[] {
  const entries: WorldListEntry[] = [];
  records.forEach((record, i) => {
    const decoded = decodeMeta(record);
    if (decoded.ok) {
      entries.push({ status: 'ok', id: ids[i], meta: decoded.value });
      return;
    }
    let name: string | null = null;
    try {
      const raw = isObject(record) ? record.name : null;
      if (typeof raw === 'string') name = normalizeName(raw, '') || null;
    } catch {
      name = null;
    }
    entries.push({ status: decoded.error, id: ids[i], name });
  });
  // Stable: worlds that cannot be opened keep their stored order at the end.
  return entries.sort(compareListEntries);
}

const playedOf = (entry: WorldListEntry): number =>
  entry.status === 'ok' ? entry.meta.playedMs : -1;

/** The order of the world list: playable worlds first, most recently played first. */
export function compareListEntries(a: WorldListEntry, b: WorldListEntry): number {
  return playedOf(b) - playedOf(a);
}
