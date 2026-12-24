// URL parameters that make a session reproducible (seed, time of day, test mode).
import { isLookChoice } from '../player/looks';
import type { GameMode } from '../actions/playerRecord';
import { normalizeRoomCode } from '../net/roomCode';
import { normalizeName } from '../save/saveFormat';
import {
  CLASSIC_GEN,
  DEFAULT_WORLD_OPTIONS,
  type WorldGen,
  isTerrainShape,
  isTreeDensity,
} from '../world/generation/worldOptions';
import { roomClockParam, type RoomClockMode } from './roomClock';
import {
  ANIMALS_MAX,
  CREATURE_CAP,
  RENDER_DISTANCE_MAX,
  RENDER_DISTANCE_MIN,
  START_TIME_OF_DAY,
} from './config';

export interface GameParams {
  seed: number;
  /** True if the seed came from the URL rather than being random. */
  seedFromUrl: boolean;
  time: number;
  freeze: boolean;
  test: boolean;
  /** The room's clock (`roomclock`): `step` in test mode unless asked for `wall`. */
  roomClock: RoomClockMode;
  /** Forces touch mode: the touch controls are shown from the start. */
  touch: boolean;
  /** True if the URL names a time of day (it then applies to a newly created world). */
  timeFromUrl: boolean;
  /** With `test`: keep the world in IndexedDB instead of in memory. */
  save: boolean;
  /** With `save`: name of the world to open or create. */
  world: string;
  /** With `test`: game mode of a world the page creates (default Creative). */
  mode: GameMode;
  /**
   * With `test`: the generator of a world the page creates. Version 1 unless `terrain` or
   * `trees` names a valid value; then version 2, a missing option taking its default.
   */
  testGen: WorldGen;
  /**
   * With `test`: the task book of an Adventure world the page creates (Phase 8). `all`
   * (default): every task done and the maximum level; `fresh`: the book at its start.
   */
  progress: 'all' | 'fresh';
  /**
   * The performance test (never with `test`): `full` and `quick` open its start page
   * with that suite, `sample` shows the result screen with a built-in result.
   */
  bench: 'off' | 'full' | 'quick' | 'sample';
  /** A room code to join (`join=`), normalised; null if none or invalid. */
  join: string | null;
  /** A player name for multiplayer (`name=`); null keeps the stored one. */
  name: string | null;
  /** A choice of look (`look=`, 0–8, Part D); null keeps the stored one. */
  look: number | null;
  /** False with `previewgl=0`: the preview of "Your player" gets no WebGL (tests). */
  previewGl: boolean;
  /**
   * Most creatures on this page (Phase 9 part A1); 0 means no animals. `animals=on|off|1–64`;
   * by default on (`CREATURE_CAP`) without `test=1` and off with it.
   */
  animals: number;
  /**
   * With `test`: `radar=1` shows the radar circle in Creative, which test mode hides there
   * (the circle setting is on by default; Creative pictures and tests stay without it).
   */
  radar: boolean;
  /**
   * Health (Phase 9 part B): `health=on|off`; by default on without `test=1` and off with
   * it, so older specs and references stay as they were. Creative has none either way.
   */
  health: boolean;
  /**
   * `lab=<id>` (Lab 1a): open this test scenario at once; null without the parameter. The
   * text as given (at most 64 characters): an id outside `[a-z0-9-]{1,24}` is unknown.
   */
  lab: string | null;
  /**
   * `story=<id>` (Kit 1a): with `test=1` the test world (in memory, or the stored one with
   * `save=1`) is a new Adventure world of this story; null without the parameter. The text
   * as given (at most 64 characters): an unknown id makes the page fail.
   */
  story: string | null;
  /** With `test`: `view=<chunks>`, the render distance of the page; null: test mode's own. */
  view: number | null;
}

/** `view=<chunks>`: the render distance of a `test=1` page (pictures of far places), or null. */
function viewParam(text: string | null): number | null {
  if (text === null || !/^\d+$/.test(text)) return null;
  return Math.min(RENDER_DISTANCE_MAX, Math.max(RENDER_DISTANCE_MIN, Number(text)));
}

/** Parses the query string. `randomSeed` supplies the seed when the URL has none. */
export function parseParams(search: string, randomSeed: () => number): GameParams {
  const query = new URLSearchParams(search);

  const seedText = query.get('seed');
  const parsedSeed = seedText !== null && /^-?\d+$/.test(seedText.trim()) ? Number(seedText) : NaN;
  const seedFromUrl = Number.isFinite(parsedSeed);
  // Seeds are unsigned 32-bit integers everywhere.
  const seed = (seedFromUrl ? parsedSeed : randomSeed()) >>> 0;

  const timeText = query.get('time');
  const parsedTime = timeText !== null && timeText.trim() !== '' ? Number(timeText) : NaN;
  const time = Number.isFinite(parsedTime) ? ((parsedTime % 1) + 1) % 1 : START_TIME_OF_DAY;

  const test = query.get('test') === '1';
  const labText = query.get('lab');
  const lab = labText === null ? null : labText.trim().slice(0, 64);
  const storyText = query.get('story');
  // A scenario in test mode is about health and creatures: both default to on there.
  const offByDefault = test && lab === null;
  const benchText = query.get('bench');
  const bench =
    benchText === '1'
      ? 'full'
      : benchText === 'quick' || benchText === 'sample'
        ? benchText
        : 'off';

  return {
    seed,
    seedFromUrl,
    time,
    freeze: query.get('freeze') === '1',
    test,
    roomClock: roomClockParam(query.get('roomclock'), test),
    touch: query.get('touch') === '1',
    timeFromUrl: Number.isFinite(parsedTime),
    save: query.get('save') === '1',
    world: normalizeName(query.get('world') ?? '', 'Test'),
    mode: query.get('mode') === 'gathering' ? 'gathering' : 'creative',
    testGen: testGenParam(query.get('terrain'), query.get('trees'), query.get('gen')),
    progress: query.get('progress') === 'fresh' ? 'fresh' : 'all',
    bench: test ? 'off' : bench,
    join: normalizeRoomCode(query.get('join') ?? ''),
    name: query.get('name'),
    look: lookParam(query.get('look')),
    previewGl: query.get('previewgl') !== '0',
    animals: animalsParam(query.get('animals'), offByDefault),
    radar: query.get('radar') === '1',
    health: healthParam(query.get('health'), offByDefault),
    lab,
    view: viewParam(query.get('view')),
    story: storyText === null ? null : storyText.trim().slice(0, 64),
  };
}

/** `animals=on` (the normal cap), `off`, or a cap of 1–64; anything else: the default. */
export function animalsParam(text: string | null, test: boolean): number {
  const value = text?.trim() ?? '';
  if (value === 'on') return CREATURE_CAP;
  if (value === 'off') return 0;
  if (/^\d{1,2}$/.test(value)) {
    const n = Number(value);
    if (n >= 1 && n <= ANIMALS_MAX) return n;
  }
  return test ? 0 : CREATURE_CAP;
}

/** `health=on` or `off`; anything else: on without `test=1`, off with it. */
export function healthParam(text: string | null, test: boolean): boolean {
  const value = text?.trim() ?? '';
  if (value === 'on') return true;
  if (value === 'off') return false;
  return !test;
}

function lookParam(text: string | null): number | null {
  if (text === null || !/^\d$/.test(text.trim())) return null;
  const look = Number(text);
  return isLookChoice(look) ? look : null;
}

/**
 * `terrain=` and `trees=` (Phase 7 part A) and `gen=2|3|4` (Phase 8 parts B2a, B3b);
 * invalid values are ignored. Without `gen`, `terrain` or `trees` give generator 2; `gen=3`
 * or `gen=4` alone gives that generator with the default options; nothing gives generator 1.
 */
function testGenParam(
  terrainText: string | null,
  treesText: string | null,
  genText: string | null,
): WorldGen {
  const terrain = isTerrainShape(terrainText) ? terrainText : null;
  const trees = isTreeDensity(treesText) ? treesText : null;
  const version = genText === '2' ? 2 : genText === '3' ? 3 : genText === '4' ? 4 : null;
  if (terrain === null && trees === null && version === null) return CLASSIC_GEN;
  return {
    version: version ?? 2,
    options: {
      terrain: terrain ?? DEFAULT_WORLD_OPTIONS.terrain,
      trees: trees ?? DEFAULT_WORLD_OPTIONS.trees,
    },
  };
}
