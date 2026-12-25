// The species table (append-only), spawn conditions and the difficulty rings around the spawn.
import type { GameMode } from '../actions/playerRecord';
import {
  BRAMBLEBUCK_HEALTH,
  CRAG_HEALTH_1,
  CRAG_HEIGHT,
  CRAG_LEASH,
  CRAG_RESPAWN_MS,
  CRAG_WALK_SPEED,
  CRAG_WIDTH,
  MURKLING_HEALTH,
  MURKLING_HEIGHT,
  MURKLING_PROWL_SPEED,
  MURKLING_RESPAWN_MS,
  MURKLING_WIDTH,
  RING_WIDTH,
  SAFE_RADIUS,
  SNARL_GROUP_MAX,
  SNARL_GROUP_MIN,
  SNARL_HEALTH_1,
  SNARL_LEASH,
  SNARL_RESPAWN_MS,
  SNARL_WALK_SPEED,
  TUFTHOP_HEALTH,
} from '../game/config';
import type { HelpText } from '../text/text';

/**
 * When a camp of a species may hold creatures. One member in Phase 9 part A; a later one
 * (`night`, `dark`, `adventureOnly`) is one member here and one `case` in `conditionHolds`.
 */
export type SpawnCondition = { kind: 'always' };

/** What a condition may look at. */
export interface ConditionContext {
  /** 0..1, 0.25 is noon. */
  timeOfDay: number;
  /** Light levels 0..15 of the cell. */
  skyLight: number;
  blockLight: number;
  mode: GameMode;
}

export function conditionHolds(condition: SpawnCondition, _ctx: ConditionContext): boolean {
  switch (condition.kind) {
    case 'always':
      return true;
  }
}

export type Gait = 'hop' | 'walk';
/**
 * `open` (Phase 9 part D): the common camp checks only, so it exists with every tree option.
 * `chamber` (Phase 9 part E): only guard camps hold it (`src/guards/guardCamps.ts`).
 * `dark` (Trial 1d): only a story's dark areas hold it (`src/enemies/darkPack.ts`).
 */
export type Habitat = 'meadow' | 'forestEdge' | 'open' | 'chamber' | 'dark';

/** One species: plain data. Feel values, chosen conservatively (Phase 9A1 report). */
export interface Species {
  /** Written into actions and messages: never renumbered or reused (`species.test.ts`). */
  id: number;
  name: string;
  /** What a player reads: a name follows signs and help everywhere, as an item's does. */
  label: HelpText;
  /** Collision box in blocks; the feet are at the box's bottom centre. */
  box: { width: number; height: number };
  gait: Gait;
  /** Blocks per second. */
  walkSpeed: number;
  fleeSpeed: number;
  /** Flee when a player is within `fleeRadius`; stop fleeing beyond `calmRadius`. */
  fleeRadius: number;
  calmRadius: number;
  /** Wander radius around the camp centre. */
  leash: number;
  group: { min: number; max: number };
  habitat: Habitat;
  hostile: boolean;
  /** Difficulty rings the species' camps may lie in (inclusive; `max` may be Infinity). */
  rings: { min: number; max: number };
  condition: SpawnCondition;
  /** Weight of the hashed pick among species that fit a camp. */
  weight: number;
  /** A removed creature comes back at its camp after this much simulation time. */
  respawnMs: number;
  /** Health of a new creature (Phase 9 part C): hits take it down, 0 kills. */
  health: number;
}

export const SpeciesId = {
  NONE: 0,
  TUFTHOP: 1,
  BRAMBLEBUCK: 2,
  SNARLSTUMP: 3,
  CRAGKEEPER: 4,
  MURKLING: 5,
} as const;

const ALWAYS: SpawnCondition = { kind: 'always' };

/** The species table. Append-only: ids are pinned by `species.test.ts`. */
export const SPECIES: readonly Species[] = [
  {
    id: SpeciesId.TUFTHOP,
    name: 'Tufthop',
    label: { en: 'Tufthop', de: 'Flaumhopser' },
    box: { width: 0.6, height: 0.6 },
    gait: 'hop',
    walkSpeed: 1.6,
    fleeSpeed: 3.6,
    fleeRadius: 4,
    calmRadius: 8,
    leash: 10,
    group: { min: 3, max: 5 },
    habitat: 'meadow',
    hostile: false,
    rings: { min: 0, max: Infinity },
    condition: ALWAYS,
    weight: 1,
    respawnMs: 120_000,
    health: TUFTHOP_HEALTH,
  },
  {
    id: SpeciesId.BRAMBLEBUCK,
    name: 'Bramblebuck',
    label: { en: 'Bramblebuck', de: 'Dornbock' },
    box: { width: 0.9, height: 1.5 },
    gait: 'walk',
    walkSpeed: 1.4,
    fleeSpeed: 4.8,
    fleeRadius: 9,
    calmRadius: 16,
    leash: 14,
    group: { min: 2, max: 3 },
    habitat: 'forestEdge',
    hostile: false,
    rings: { min: 0, max: Infinity },
    condition: ALWAYS,
    weight: 1,
    respawnMs: 180_000,
    health: BRAMBLEBUCK_HEALTH,
  },
  {
    // Phase 9 part D: hostile, on its own camp grid (`src/enemies/`). It never flees, so
    // the flee values are 0; the camp's tier decides its real health and fight values.
    id: SpeciesId.SNARLSTUMP,
    name: 'Snarlstump',
    label: { en: 'Snarlstump', de: 'Knurrstumpf' },
    box: { width: 0.8, height: 1.1 },
    gait: 'walk',
    walkSpeed: SNARL_WALK_SPEED,
    fleeSpeed: 0,
    fleeRadius: 0,
    calmRadius: 0,
    leash: SNARL_LEASH,
    group: { min: SNARL_GROUP_MIN, max: SNARL_GROUP_MAX },
    habitat: 'open',
    hostile: true,
    rings: { min: 1, max: Infinity },
    condition: ALWAYS,
    weight: 1,
    respawnMs: SNARL_RESPAWN_MS,
    health: SNARL_HEALTH_1,
  },
  {
    // Phase 9 part E: the guard of a shaft's chamber (`src/guards/`); only guard camps hold
    // it. Too big for the one-block spiral, so it never leaves its chamber.
    id: SpeciesId.CRAGKEEPER,
    name: 'Cragkeeper',
    label: { en: 'Cragkeeper', de: 'Felswächter' },
    box: { width: CRAG_WIDTH, height: CRAG_HEIGHT },
    gait: 'walk',
    walkSpeed: CRAG_WALK_SPEED,
    fleeSpeed: 0,
    fleeRadius: 0,
    calmRadius: 0,
    leash: CRAG_LEASH,
    group: { min: 1, max: 1 },
    habitat: 'chamber',
    hostile: true,
    rings: { min: 1, max: Infinity },
    condition: ALWAYS,
    weight: 1,
    respawnMs: CRAG_RESPAWN_MS,
    health: CRAG_HEALTH_1,
  },
  {
    // Trial 1d (Story 3): lives in a story's named dark areas only, never in a camp; its
    // behaviour is `DarkPack`'s, not the hostile brain's.
    id: SpeciesId.MURKLING,
    name: 'Murkling',
    label: { en: 'Murkling', de: 'Finsterling' },
    box: { width: MURKLING_WIDTH, height: MURKLING_HEIGHT },
    gait: 'walk',
    walkSpeed: MURKLING_PROWL_SPEED,
    fleeSpeed: 0,
    fleeRadius: 0,
    calmRadius: 0,
    leash: 8,
    group: { min: 1, max: 1 },
    habitat: 'dark',
    hostile: true,
    rings: { min: 1, max: Infinity },
    condition: ALWAYS,
    weight: 1,
    respawnMs: MURKLING_RESPAWN_MS,
    health: MURKLING_HEALTH,
  },
];

/** The species of an id in a table, or null for 0 and unknown ids (a newer build's). */
export function speciesById(id: number, table: readonly Species[] = SPECIES): Species | null {
  for (const s of table) if (s.id === id) return s;
  return null;
}

/** Ring 0 inside `SAFE_RADIUS`, then one ring per `RING_WIDTH` blocks. */
export function ringOf(distanceFromSpawn: number): number {
  if (distanceFromSpawn < SAFE_RADIUS) return 0;
  return 1 + Math.floor((distanceFromSpawn - SAFE_RADIUS) / RING_WIDTH);
}

/**
 * The rules a species table must keep: unique positive ids, sane values, and no hostile
 * species in ring 0 (the safe zone). Returns the problems found; empty means valid.
 */
export function checkSpeciesTable(table: readonly Species[]): string[] {
  const problems: string[] = [];
  const ids = new Set<number>();
  for (const s of table) {
    if (!Number.isInteger(s.id) || s.id <= 0 || s.id > 255) problems.push(`${s.name}: bad id`);
    if (ids.has(s.id)) problems.push(`${s.name}: id ${s.id} used twice`);
    ids.add(s.id);
    if (s.hostile && s.rings.min < 1) problems.push(`${s.name}: hostile inside the safe zone`);
    if (s.rings.min > s.rings.max) problems.push(`${s.name}: empty rings`);
    if ((s.habitat === 'chamber' || s.habitat === 'dark') && !s.hostile)
      problems.push(`${s.name}: ${s.habitat} not hostile`);
    // A hostile species never flees (Phase 9 part D).
    if (!s.hostile && s.calmRadius <= s.fleeRadius)
      problems.push(`${s.name}: calm radius not beyond flee`);
    if (s.group.min < 1 || s.group.max < s.group.min || s.group.max > 8) {
      problems.push(`${s.name}: bad group`);
    }
    if (s.weight <= 0) problems.push(`${s.name}: weight not positive`);
    if (!Number.isInteger(s.health) || s.health < 1) problems.push(`${s.name}: bad health`);
  }
  return problems;
}
