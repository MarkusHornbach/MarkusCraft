// The goal bot: plays an Adventure world through a LocalSession with valid actions only,
// one generic skill per task type, and keeps a rough clock of how long it took (plan 5.10).
import type { Attacker } from '../health/health';
import type { RestOutcome } from '../health/rest';
import type { Action } from '../actions/actions';
import type { ActionResult } from '../actions/apply';
import { createPlayerRecord } from '../actions/playerRecord';
import { LocalSession, SOLO_PLAYER, type SessionListener } from '../actions/Session';
import {
  CHUNK_SIZE,
  type MeleeValues,
  EAT_MS,
  HEALTH_MAX,
  PLAYER_EYE_HEIGHT,
  RADAR_FAR_RADIUS,
  RADAR_PLACE_FAR_RADIUS,
  RADAR_RADIUS,
  REACH,
  WORLD_HEIGHT,
  FALL_FREE_BLOCKS,
} from '../game/config';
import { BreathTracker } from '../health/breath';
import { meleeOf } from '../hunting/attack';
import { fallDamage } from '../health/health';
import { maxHealthOf } from '../health/maxHealth';
import { breakTimeMs, dropOf, toolClassOf } from '../items/hardness';
import { countItems, fits } from '../items/inventory';
import { Item, getItemDef, itemLabel, toolOf } from '../items/items';
import { RECIPES, type Recipe, STATION_BLOCKS, stationsNear } from '../items/recipes';
import { isLightSource } from '../progress/check';
import {
  type ProgressOutcome,
  countOf,
  featureUnlocked,
  levelOf,
  openChapter,
  recipeUnlocked,
} from '../progress/progress';
import {
  BOT_TIME,
  FEATURE_UNLOCKS,
  NATURAL_BLOCKS,
  PROGRESS_TABLES,
  type ProgressTables,
  TASKS,
  type Task,
} from '../progress/tables';
import { layerByKey, PLACE_LAYERS } from '../radar/layers/catalogue';
import { focusOf } from '../radar/layers/states';
import { PlaceIndex } from '../radar/places';
import { scanRadar, worldProbe } from '../radar/scan';
import { VeinIndex } from '../radar/veins';
import { BLOCK_SOLID, Block, isSupport } from '../world/blocks';
import { shaftChestCell } from '../world/generation/shafts';
import { findSpawn } from '../world/generation/spawn';
import { TerrainV4 } from '../world/generation/terrainV4';
import { type Place, getTerrain } from '../world/generation/terrain';
import { type Cell as WalkCell, walkTo } from './walk';
import type { WorldGen } from '../world/generation/worldOptions';
import { blockOf, skyOf } from '../world/light/lightRules';
import { type Chunk, blockIndex } from '../world/chunk';
import { World } from '../world/World';
import { type CreatureWorld, creatureWorldOf } from '../creatures/creaturePhysics';
import { CREATURE_TICK_MS, CreatureSim } from '../creatures/CreatureSim';
import { type Camp, campPlanner } from '../creatures/camps';
import { type BotHunting, eatIfLow, emptyHunting, huntFor, huntOne, speciesDropping } from './hunt';
import {
  type BotEnemies,
  chapterEntry,
  emptyEnemies,
  fightEntry,
  fightOne,
  hostileCampsNear,
  inHostileZone,
} from './fight';
import { HOSTILE_ZONE } from '../enemies/tiers';
import { SpeciesId, speciesById } from '../creatures/species';
import { unavailableText } from '../progress/view';
import { hostileRulesOf } from '../story/rules';
import { SignIndex, type SignView } from '../story/signs';
import { layoutOf } from '../story/baseLayout';
import type { MidnightValues } from '../story/midnight';
import { type BotDark, emptyDark, lightDarkAreas, walkDark } from './dark';
import { darkAreasOf } from '../story/dark';
import { FixedCells } from './fixedCells';
import { AreaIndex, type CellEdit } from '../story/areas';
import { type Story, storyTables } from '../story/story';
import { storyStartRecord } from '../actions/storyStart';
import { secondsUntil, timeAfter } from '../world/dayNight';
import type { OpenTasksSample, TimelineEvent } from './pacing';
import { fightGuard, inGuardedShaft } from './guardFight';
import { english } from '../text/text';

export type Cell = readonly [number, number, number];

/** When a task was finished, and what the bot did up to then. */
export interface TaskTime {
  id: number;
  label: string;
  chapter: number;
  /** Bot time from the previous task's end to this one's (ms). */
  ms: number;
  /** Bot time since the start when it was done (ms). */
  atMs: number;
}

export interface BotRun {
  seed: number;
  gen: WorldGen;
  completed: boolean;
  /** Why the run stopped early, with the task and position. */
  error: string | null;
  /**
   * Phase 9 part E1: the task the run ended at because the world cannot give it (task 30
   * on generators 1–3: "Needs a world with loot chests"), or null.
   */
  stoppedAt: { task: number; text: string } | null;
  /** Phase 9 part E1: the tier of the Cragkeeper the bot defeated, or null. */
  guardTier: number | null;
  tasks: TaskTime[];
  levelUps: { level: number; atMs: number }[];
  totalMs: number;
  actions: number;
  broken: number;
  /** Every recipe unlocked at the end. */
  allUnlocked: boolean;
  /** Cells whose stored light differs from the reference at the end (must be 0). */
  lightErrors: number;
  /**
   * Breaks in the dark before a light source was unlocked, per open task and block kind
   * (Fix Adventure 1). A report, never a failure.
   */
  darkBreaks: DarkBreaks[];
  /** Bot time when the radar unlocked (task 8 done), or null (Phase 8 part B1). */
  radarAtMs: number | null;
  /** The radar is unlocked at the end. */
  radarUnlocked: boolean;
  /** At the start of tasks 12 and 16: the radar's nearest vein against the brute force. */
  radar: RadarCheck[];
  /** At the start of task 16 (generator 3): the nearest place per kind (Phase 8 part B2b). */
  places: PlaceCheck[];
  /** Loot chests emptied because they were in the bot's way (Phase 8 part B3b). */
  accidentalLoots: number;
  /** The loot run's trips (`--loot`): when, how long, what they brought. */
  trips: LootTrip[];
  /**
   * The safe zone's measure (Phase 9 part A1): the largest horizontal distance from the
   * spawn of any cell the bot stood in or broke during the book, loot trips left out.
   */
  maxSpawnDistance: number;
  /** The same during loot trips only (0 without any). */
  maxTripSpawnDistance: number;
  /** What health measured (Phase 9 part B1). */
  health: BotHealth;
  /** What hunting measured (Phase 9 part C). */
  hunting: BotHunting;
  /** What hostile creatures did: aggro and damage per chapter, fights per task (9D). */
  enemies: BotEnemies;
  /** Recipe ids the bot crafted at least once (the record's `crafted`). */
  recipesCrafted: readonly number[];
}

/** Damage the bot took during one task (only tasks with damage are listed). */
export interface TaskDamage {
  task: number;
  falls: number;
  fallDamage: number;
  drownTicks: number;
}

/** The bot's health over a run (Phase 9 part B1, plan 6.8). */
export interface BotHealth {
  /** The lowest health the bot had (`HEALTH_MAX` if never hurt). */
  lowest: number;
  /** Falls that hurt, the largest drop (blocks; any fall) and the points they took. */
  falls: number;
  largestDrop: number;
  fallDamage: number;
  drownTicks: number;
  /** The cause if the bot died (the run then failed). */
  died: string | null;
  tasks: TaskDamage[];
}

/** One trip of the loot run to a loot chest (Phase 8 part B3b). */
export interface LootTrip {
  label: string;
  /** Bot time of the trip; never part of a task's time. */
  ms: number;
  /** Horizontal distance from where the trip started to the chest; null: none found. */
  distance: number | null;
  /** The items taken. */
  items: { item: number; count: number }[];
}

/** The loot run's second trip goes to the nearest other loot chest within this distance. */
export const LOOT_TRIP_RADIUS = 192;
/** The chapter at whose start the second trip is made. */
export const LOOT_TRIP_CHAPTER = 4;
/** The hunting chapter (Phase 9 part C): from here on the safe zone is not measured. */
export const HUNT_CHAPTER = 6;
/** The guarded shafts' chapter (Phase 9 part E1): before it no guard may notice the bot. */
export const GUARD_CHAPTER = 8;
/** A cell's chunk and its place in it, as shifts of whole coordinates (`CHUNK_SIZE` is 16). */
const CHUNK_BITS = Math.log2(CHUNK_SIZE);
const CHUNK_MASK = CHUNK_SIZE - 1;
/** Chunks the bot keeps at hand: 64 × 64 places. */
const NEAR_BITS = 6;
const NEAR_MASK = 2 ** NEAR_BITS - 1;
/** Story 2a: zone visits kept for the report (the count is what the tests read). */
const ZONE_VISITS_KEPT = 64;
/** Story 2a: nested detours round hostile zones at most. */
const DETOUR_DEPTH = 6;
/** Story 2a: a detour passes a zone at least this far outside it (blocks). */
const DETOUR_CLEAR = 6;
/** Story 2a: `walkOn` keeps out of the zones of camps within this of the bot. */
const WALK_ZONE_RADIUS = 160;
/** Story 2b: how far `climbOut` looks for a column to climb in. */
const CLIMB_OUT_RADIUS = 4;
/** Trial 1a: a pit dug for plate blocks is left within this many blocks. */
const PIT_RADIUS = 6;
/** Trial 1g: … and an open shaft or a treetop up to this many times as far to each side. */
const ASIDE_TRIES = 2;

export interface BotOptions {
  /** The loot run: fetch the spawn chest before task 1 and a far one at chapter 4. */
  loot?: boolean;
  /**
   * With `loot`: false makes the same trips without taking anything (the control run: the
   * trips' tunnels change later walks, which is no effect of the items).
   */
  take?: boolean;
  /**
   * Kit 1a: the world is this story's (generator 5): the session runs its triggers with its
   * book, and bot time moves the time of day (`src/bot/story.ts`).
   */
  story?: Story;
  /**
   * Story 3 H2: the bot plays as the host of a room (`src/testing/roomBot.ts`): the room is opened
   * on the bot's world and reports to `listener`.
   */
  room?: (bot: Bot, listener: SessionListener) => BotRoom;
  /** Story 3 H11: other values for the sleep that ends at midnight (alone only). */
  midnight?: MidnightValues;
}

/** What the bot asks of its session, alone or in a room. */
export type BotSession = Pick<
  LocalSession,
  | 'record'
  | 'progress'
  | 'flags'
  | 'vitals'
  | 'anyProtection'
  | 'submit'
  | 'damage'
  | 'notePose'
  | 'noteTime'
  | 'noteStory'
  | 'protectedAt'
  | 'storyCamps'
  | 'changeFlags'
  | 'replaceRecord'
  | 'replaceProgress'
  | 'fireRoad'
> & { readonly conditionContext?: LocalSession['conditionContext'] };

/**
 * The room a bot hosts. It steps its own creatures and time: `session.noteTime` runs it up to the
 * bot's clock, and strikes reach the record without the bot's doing.
 */
export interface BotRoom {
  readonly session: BotSession;
  readonly creatures: CreatureSim;
  /** The room's time of day: a sleep of all moves it. */
  timeOfDay(): number;
}

/** A nearest place: in range (`dy` known) or beyond it (`dy` null), relative to the feet. */
export interface NearestPlace {
  dx: number;
  dy: number | null;
  dz: number;
  dist: number;
}

export interface PlaceCheck {
  task: number;
  kind: string;
  radar: NearestPlace | null;
  bruteForce: NearestPlace | null;
  /** The block of the generated world at the brute force's place cell (a shaft's top). */
  block: number | null;
}

/** The task at whose start the places are checked: "Mine 20 iron ore". */
export const PLACE_CHECK_TASK = 16;

/** A nearest ore cell, relative to the feet cell. */
export interface NearestOre {
  dx: number;
  dy: number;
  dz: number;
  dist: number;
}

export interface RadarCheck {
  task: number;
  kind: string;
  radar: NearestOre | null;
  bruteForce: NearestOre | null;
}

/** Tasks at whose start the radar is checked: "Mine 32 coal", "Mine 20 iron ore". */
export const RADAR_CHECK_TASKS: readonly number[] = [12, 16];

export interface DarkBreaks {
  task: number;
  block: number;
  count: number;
}

/** A face this dim or dimmer (max of sky and block light) is practically black on screen. */
export const DARK_LIGHT = 4;
const LIGHT_SOURCES = RECIPES.filter(isLightSource);

/** Blocks a pillar is built of, in the order the bot uses them. */
const PILLAR_BLOCKS: readonly number[] = [Block.DIRT, Block.GRASS, Block.STONE, Block.SAND];
/** Items the bot throws away when it needs room, least useful first. */
const JUNK: readonly number[] = [Block.LEAVES, Block.CLAY, Block.GRASS, Block.DIRT, Block.SAND];
/** How far the bot looks for a block it needs (blocks, horizontally). */
const SEARCH_RADIUS = 64;
const STEP_GUARD = 4000;
/** A run stops after this much bot time: something went wrong. */
const MAX_BOT_MS = 3 * 60 * 60 * 1000;

const TOOL_ITEMS: readonly number[] = [
  Item.IRON_PICKAXE,
  Item.STONE_PICKAXE,
  Item.WOODEN_PICKAXE,
  Item.IRON_AXE,
  Item.STONE_AXE,
  Item.WOODEN_AXE,
  Item.IRON_SHOVEL,
  Item.STONE_SHOVEL,
  Item.WOODEN_SHOVEL,
];

class BotError extends Error {}

export class Bot {
  readonly world: World;
  readonly session: BotSession;
  private readonly inRoom: boolean;
  /** The room's clock, when it plays in one. */
  private roomTime: (() => number) | null = null;
  pose: { x: number; y: number; z: number };
  clockMs = 0;
  actions = 0;
  /** Story 1a: the `say` texts of fired triggers, in order. */
  readonly said: string[] = [];
  /** Trial 1g: the sign read last, as the session showed it. */
  signShown: SignView | null = null;
  /** Story 2a: the success events in bot time (plan 6.3, `src/bot/pacing.ts`). */
  readonly timeline: TimelineEvent[] = [];
  /** Story 2a: the open chapter's open task count at every change (story worlds). */
  readonly openTasks: OpenTasksSample[] = [];
  broken = 0;
  readonly tasks: TaskTime[] = [];
  readonly levelUps: { level: number; atMs: number }[] = [];
  private lastDoneMs = 0;
  private lastResult: ActionResult | null = null;
  /** Stations the bot placed and has not taken back yet. */
  private readonly placedStations: Cell[] = [];
  /** The task being played (0 before the first). */
  private currentTask = 0;
  /** Dark breaks by `task:block`, in the order they first happened. */
  private readonly dark = new Map<string, DarkBreaks>();
  readonly radarChecks: RadarCheck[] = [];
  readonly placeChecks: PlaceCheck[] = [];
  accidentalLoots = 0;
  readonly trips: LootTrip[] = [];
  maxSpawnDistance = 0;
  maxTripSpawnDistance = 0;
  /** True during a loot trip: its distances are kept apart. */
  private inTrip = false;
  private spawnX = 0;
  private spawnZ = 0;
  private readonly veins: VeinIndex;
  private readonly places: PlaceIndex;
  /** Breath, stepped by the bot time between moves and actions (Phase 9 part B1). */
  private readonly breath = new BreathTracker();
  /** Story 2b: the story's unbreakable template cells, or null. */
  private readonly fixedCells: FixedCells | null;
  /** Story 2b: the tables recipe locks are read from (a story's own unlock table). */
  private readonly unlockTables: ProgressTables;
  private breathAtMs = 0;
  /** The creatures, from the hunting chapter on (Phase 9 part C); null before. */
  creatures: CreatureSim | null = null;
  private creatureView: CreatureWorld | null = null;
  readonly hunting: BotHunting = emptyHunting();
  readonly enemies: BotEnemies = emptyEnemies();
  /** The sim's aggro and missed-slam counts already booked to a chapter or task. */
  private bookedAggro = 0;
  private bookedMissed = 0;
  private bookedGuardAggro = 0;
  private bookedLungeMisses = 0;
  private bookedLungeStrikes = 0;
  /** When the bot may hit again (Balance 1): the session's vitals, so the cooldown spans hunts. */
  get hitReadyMs(): number {
    return this.session.vitals.hitReadyMs;
  }

  /** The melee values of the held item (Balance 1). */
  melee(): MeleeValues {
    return meleeOf(this.session.record.slots[this.session.record.selectedSlot]?.item ?? null);
  }
  /** Camps found without a live creature: camp id → bot time their respawn is due. */
  readonly emptyCamps = new Map<number, number>();
  /** Creatures given up on since the last kill. */
  giveUpsInARow = 0;
  /**
   * The safe zone measures chapters 1–5 only: the hunt walks to camps far from the spawn
   * (Phase 9 part C).
   */
  private beyondSafeZone = false;
  readonly health: BotHealth = {
    lowest: HEALTH_MAX,
    falls: 0,
    largestDrop: 0,
    fallDamage: 0,
    drownTicks: 0,
    died: null,
    tasks: [],
  };

  constructor(
    readonly seed: number,
    readonly gen: WorldGen,
    readonly options: BotOptions = {},
  ) {
    this.world = new World(seed, gen);
    this.veins = new VeinIndex(seed, gen);
    this.places = new PlaceIndex(seed, gen);
    const spawn = findSpawn(getTerrain(seed, gen));
    const cx = Math.floor(spawn.x / 16);
    const cz = Math.floor(spawn.z / 16);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) this.world.generate(cx + dx, cz + dz);
    }
    // Light around the start, so that the light invariant is checked where the bot digs.
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) this.world.light(cx + dx, cz + dz);
    }
    this.pose = { x: spawn.x + 0.5, y: spawn.y, z: spawn.z + 0.5 };
    this.spawnX = spawn.x;
    this.spawnZ = spawn.z;
    const world = this.world;
    const reader = {
      // The bot knows the world: chunks appear as it looks at them.
      getBlock: (x: number, y: number, z: number): number => this.block([x, y, z]),
      // Only the session sets blocks and states (the pipeline rule): it gets the world's
      // own methods.
      setBlock: world.setBlock.bind(world),
      getState: world.getState.bind(world),
      setState: world.setState.bind(world),
      // Story 3 A2: known where the bot lit the dark areas, as a screen lights its chunks.
      getLight: world.getLight.bind(world),
      states: world.states,
      // Trial 1a: what was placed in an open cell may be taken again. Only for stories with
      // open cells: the edits also keep placed leaves, which older runs never saw.
      ...(options.story?.areas.some((a) => a.open) ? { edits: world.edits } : {}),
    };
    this.unlockTables = options.story ? storyTables(options.story) : PROGRESS_TABLES;
    // Story 2b: the unbreakable cells of the story's templates (`avoidFixed`).
    this.fixedCells =
      options.story && (options.story.placements ?? []).length > 0
        ? new FixedCells(layoutOf(options.story))
        : null;
    // Kit 1b: the story's areas with markers resolved; they are its zones too.
    const storyIndex = options.story ? new AreaIndex(layoutOf(options.story).areas) : null;
    const listener: SessionListener = {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: (_action, result) => {
        this.actions++;
        this.lastResult = result;
      },
      onProgress: (_progress, outcomes) => this.onOutcomes(outcomes),
      // Trial 1g: what a read sign showed (a test player needs time for its text).
      onSign: (_cell, view) => {
        this.signShown = view;
      },
      // Story 1a: the trigger notices in order (the bot does not read the screen).
      onFlags: (_flags, _changes, _fired, said) => {
        for (const text of said.map(english)) {
          this.said.push(text);
          this.timeline.push({ ms: this.clockMs, kind: 'said', detail: text });
        }
        this.syncStoryCamps();
      },
      // Story 3 H11: a sleep alone skips the night.
      onTime: (time) => (this.dayShiftS += secondsUntil(this.timeOfDay, time)),
      // In a room the creatures' strikes are dealt by the host.
      onDeath: (cause) => {
        if (!this.inRoom) return;
        this.health.died = cause;
        this.health.lowest = 0;
      },
    };
    const room = options.room?.(this, listener);
    this.inRoom = room !== undefined;
    if (room) {
      this.roomTime = () => room.timeOfDay();
      this.creatures = room.creatures;
      this.session = room.session;
      return;
    }
    this.session = new LocalSession(
      {
        world: reader,
        mode: 'gathering',
        pose: () => this.pose,
        nowMs: () => this.clockMs,
        creatures: () => this.creatures,
      },
      options.story ? storyStartRecord(options.story) : createPlayerRecord('gathering'),
      listener,
      undefined,
      undefined,
      options.story
        ? {
            triggers: options.story.triggers,
            areas: storyIndex ?? new AreaIndex([]),
            zones: storyIndex ?? undefined,
            tables: storyTables(options.story),
            flags: [],
            gen: gen.version,
            spawn: { x: spawn.x, z: spawn.z },
            time: options.story.time,
            signs: new SignIndex(
              options.story.signs ?? [],
              layoutOf(options.story),
              options.story.newest,
            ),
            layout: layoutOf(options.story),
            camps: options.story.camps ?? [],
            ...(options.story.appearing ? { appearing: options.story.appearing } : {}),
            ...(options.story.feeds ? { feeds: options.story.feeds } : {}),
            ...(options.story.oneFlame ? { oneFlame: options.story.oneFlame } : {}),
            ...(options.story.levers ? { levers: options.story.levers } : {}),
            ...(options.story.locks ? { locks: options.story.locks } : {}),
            ...(options.story.fireRoad ? { fireRoad: options.story.fireRoad } : {}),
            ...(options.story.rules ? { rules: options.story.rules } : {}),
            ...(options.midnight ? { midnight: options.midnight } : {}),
          }
        : null,
    );
  }

  /** Trial 1d: the bot's runs through the dark. */
  readonly darkRuns: BotDark = emptyDark();

  /**
   * Trial 1g: a player is slower than the bot, so its day goes by faster: seconds of the day per
   * second of bot time, and the seconds skipped (a night slept through).
   */
  dayRate = 1;
  dayShiftS = 0;
  /** Trial 1g: whether it refuses a dark run it is too hurt for (a test player goes and may die). */
  sparesItself = true;

  /** The time of day (Kit 1a, story worlds): the story's start time moved by bot time. */
  get timeOfDay(): number {
    if (this.roomTime) return this.roomTime();
    const start = this.options.story?.time ?? 0;
    return timeAfter(start, (this.clockMs / 1000) * this.dayRate + this.dayShiftS);
  }

  /** The story step after a move or a wait (Kit 1a; nothing outside story worlds). */
  private noteStory(): void {
    this.session.noteStory({ feet: this.pose, time: this.timeOfDay });
  }

  /** Story 3 H11: asks for a rest at a fire within reach; what the fire answered. */
  rest([x, y, z]: Cell): RestOutcome | null {
    // The session judges by the time it noted last.
    this.pass(0);
    this.submit({ kind: 'rest', x, y, z });
    const result = this.lastResult;
    return result?.ok ? (result.rest ?? null) : null;
  }

  /**
   * Story 3 A3: from the fire bowl in a cell to another stop of the road; false while an enemy is
   * after the bot. Any other refusal ends the run.
   */
  travel([x, y, z]: Cell, to: string): boolean {
    this.pass(0);
    const action: Action = { kind: 'travel', x, y, z, to };
    this.lastResult = null;
    this.session.submit(action);
    const result = this.lastResult as ActionResult | null;
    if (!result) this.fail(`no answer to ${JSON.stringify(action)}`);
    if (!result.ok && result.reason === 'danger') return false;
    if (!result.ok) this.fail(`${JSON.stringify(action)} was refused: ${result.reason}`);
    if (!result.travel) this.fail(`${JSON.stringify(action)} leads nowhere`);
    this.pose = { ...result.travel };
    this.session.notePose(this.pose.y);
    this.clockMs += BOT_TIME.actionRepeatMs;
    this.pass(0);
    return true;
  }

  private onOutcomes(outcomes: readonly ProgressOutcome[]): void {
    for (const outcome of outcomes) this.noteTimeline(outcome);
    this.noteOpenTasks();
    for (const outcome of outcomes) {
      if (outcome.kind === 'taskDone') {
        const task = (this.options.story ? storyTables(this.options.story).tasks : TASKS).find(
          (t) => t.id === outcome.task,
        );
        this.tasks.push({
          id: outcome.task,
          label: task ? english(task.label) : '',
          chapter: task?.chapter ?? 0,
          ms: this.clockMs - this.lastDoneMs,
          atMs: this.clockMs,
        });
        this.lastDoneMs = this.clockMs;
      } else if (outcome.kind === 'levelUp') {
        this.levelUps.push({ level: outcome.level, atMs: this.clockMs });
      }
    }
  }

  // --- the world -----------------------------------------------------------------------

  block([x, y, z]: Cell): number {
    return this.blockAt(x, y, z);
  }

  /** Story 3 B7: the walk searches ask this many million times, from chunk to chunk and back. */
  readonly blockAt = (x: number, y: number, z: number): number => {
    if (y < 0) return Block.BEDROCK;
    if (y >= WORLD_HEIGHT) return Block.AIR;
    const cx = x >> CHUNK_BITS;
    const cz = z >> CHUNK_BITS;
    const place = ((cx & NEAR_MASK) << NEAR_BITS) | (cz & NEAR_MASK);
    let chunk = this.nearChunks[place];
    if (!chunk || chunk.cx !== cx || chunk.cz !== cz) {
      chunk = this.world.getChunk(cx, cz) ?? this.world.generate(cx, cz);
      this.nearChunks[place] = chunk;
    }
    return chunk.blocks[blockIndex(x & CHUNK_MASK, y, z & CHUNK_MASK)];
  };
  /** The chunks looked at last, by the low bits of their place; the bot's world never drops one. */
  private readonly nearChunks: (Chunk | undefined)[] = [];

  solid(cell: Cell): boolean {
    return BLOCK_SOLID[this.block(cell)] === 1;
  }

  get cell(): Cell {
    return [Math.floor(this.pose.x), Math.floor(this.pose.y), Math.floor(this.pose.z)];
  }

  count(item: number): number {
    return countItems(this.session.record.slots, item);
  }

  private open([x, y, z]: Cell): boolean {
    return (
      [
        [x + 1, y, z],
        [x - 1, y, z],
        [x, y + 1, z],
        [x, y - 1, z],
        [x, y, z + 1],
        [x, y, z - 1],
      ] as const
    ).some((c) => !this.solid(c));
  }

  private withinReach([x, y, z]: Cell): boolean {
    const dx = x + 0.5 - this.pose.x;
    const dy = y + 0.5 - (this.pose.y + PLAYER_EYE_HEIGHT);
    const dz = z + 0.5 - this.pose.z;
    return Math.hypot(dx, dy, dz) <= REACH - 0.5;
  }

  fail(text: string): never {
    const [x, y, z] = this.cell;
    throw new BotError(`${text} (at ${x},${y},${z}, ${(this.clockMs / 1000).toFixed(0)} s)`);
  }

  // --- actions -------------------------------------------------------------------------

  /** Every action must be accepted: a refusal ends the run. */
  /** The task being played (0 before the first). */
  get task(): number {
    return this.currentTask;
  }

  submit(action: Action): void {
    this.lastResult = null;
    this.session.submit(action);
    const result = this.lastResult as ActionResult | null;
    if (!result) this.fail(`no answer to ${JSON.stringify(action)}`);
    if (!result.ok) this.fail(`${JSON.stringify(action)} was refused: ${result.reason}`);
    if (this.clockMs > MAX_BOT_MS) this.fail('the run takes too long');
    this.noteHealth();
  }

  // --- health (Phase 9 part B1) ----------------------------------------------------------

  /** Damage of the open task, created on its first hit. */
  private taskDamage(): TaskDamage {
    let entry = this.health.tasks.find((t) => t.task === this.currentTask);
    if (!entry) {
      entry = { task: this.currentTask, falls: 0, fallDamage: 0, drownTicks: 0 };
      this.health.tasks.push(entry);
    }
    return entry;
  }

  /** Submits a `hurt` as a screen would; a death ends the run. */
  private hurt(action: Action & { kind: 'hurt' }): void {
    this.lastResult = null;
    this.session.submit(action);
    const result = this.lastResult as ActionResult | null;
    if (!result?.ok) this.fail(`${JSON.stringify(action)} was refused`);
    this.health.lowest = Math.min(this.health.lowest, this.session.record.health);
    if (result.death) {
      this.health.died = result.death.cause;
      this.health.lowest = 0;
      this.fail(`died: ${result.death.cause}`);
    }
  }

  /**
   * After every move and action: breath for the bot time that passed, with the head in the
   * cell above the feet, its drowning ticks, and regeneration on the bot's clock.
   */
  private noteHealth(): void {
    const dt = this.clockMs - this.breathAtMs;
    this.breathAtMs = this.clockMs;
    const [x, y, z] = this.cell;
    const ticks = this.breath.step(this.block([x, y + 1, z]) === Block.WATER, dt);
    for (let i = 0; i < ticks; i++) {
      this.health.drownTicks++;
      this.taskDamage().drownTicks++;
      this.hurt({ kind: 'hurt', cause: 'drown' });
    }
    this.session.noteTime(this.clockMs);
    this.advanceCreatures();
  }

  // --- creatures (Phase 9 part C) ----------------------------------------------------------

  /** The creature sim, made on first use with the world's natural camps, at the bot's clock. */
  startCreatures(): CreatureSim {
    if (this.creatures) return this.creatures;
    const sim = new CreatureSim(campPlanner(this.seed, this.gen));
    const view = creatureWorldOf(this.world);
    this.creatures = sim;
    this.creatureView = view;
    sim.setHostileRules(hostileRulesOf(this.options.story?.rules));
    this.syncStoryCamps();
    const story = this.options.story;
    if (story?.dark) {
      lightDarkAreas(this, story);
      sim.setDarkAreas(darkAreasOf(story, this.session.conditionContext?.()));
      sim.setTime(this.timeOfDay);
    }
    sim.step(this.clockMs, [this.pose], view);
    return sim;
  }

  /**
   * Story 1a: the story's camps whose `while` holds, placed in the sim as `Game` does (on
   * start and after every flag change, through the same `storyCampsHolding`).
   */
  private syncStoryCamps(): void {
    const story = this.options.story;
    if (!story || !this.creatures || this.inRoom) return;
    if (story.dark?.some((d) => d.when)) {
      this.creatures.setDarkAreas(darkAreasOf(story, this.session.conditionContext?.()));
    }
    if (!story.camps) return;
    this.creatures.setStoryCamps(this.session.storyCamps() ?? []);
  }

  /**
   * Ticks the sim up to the bot's clock, with the bot as the one player and a target (it
   * plays Adventure with health, Phase 9 part D). Each strike is creature damage to the
   * session; a death ends the run.
   */
  advanceCreatures(): void {
    if (this.inRoom) {
      this.session.noteTime(this.clockMs);
      if (this.health.died !== null) this.fail(`died: ${this.health.died}`);
      this.health.lowest = Math.min(this.health.lowest, this.session.record.health);
      return;
    }
    const sim = this.creatures;
    const view = this.creatureView;
    if (!sim || !view) return;
    const players = [{ ...this.pose, id: SOLO_PLAYER, target: true }];
    sim.setTime(this.timeOfDay);
    while (sim.nowMs + CREATURE_TICK_MS <= this.clockMs) {
      sim.tick(players, view);
      for (let i = 0; i < sim.strikes.count; i++) {
        const s = sim.strikes.items[i];
        this.struck(s.damage, sim.attackerOf(s.creature));
      }
    }
    const chapter = TASKS.find((t) => t.id === this.currentTask)?.chapter ?? 0;
    if (sim.stats.aggro > this.bookedAggro) {
      chapterEntry(this.enemies, chapter).aggro += sim.stats.aggro - this.bookedAggro;
      this.bookedAggro = sim.stats.aggro;
    }
    if (sim.stats.guardAggro > this.bookedGuardAggro) {
      chapterEntry(this.enemies, chapter).guardAggro +=
        sim.stats.guardAggro - this.bookedGuardAggro;
      this.bookedGuardAggro = sim.stats.guardAggro;
    }
    if (sim.stats.lungeMisses > this.bookedLungeMisses) {
      fightEntry(this.enemies, this.currentTask).lungesDodged +=
        sim.stats.lungeMisses - this.bookedLungeMisses;
      this.bookedLungeMisses = sim.stats.lungeMisses;
    }
    if (sim.stats.lungeStrikes > this.bookedLungeStrikes) {
      // `struck` booked these as slams; they were lunges.
      const entry = fightEntry(this.enemies, this.currentTask);
      entry.lungesTaken += sim.stats.lungeStrikes - this.bookedLungeStrikes;
      entry.slamsTaken -= sim.stats.lungeStrikes - this.bookedLungeStrikes;
      this.bookedLungeStrikes = sim.stats.lungeStrikes;
    }
    if (sim.stats.missed > this.bookedMissed) {
      fightEntry(this.enemies, this.currentTask).slamsDodged +=
        sim.stats.missed - this.bookedMissed;
      this.bookedMissed = sim.stats.missed;
    }
  }

  /** A creature's slam on the bot: the session's damage (cause `creature`). */
  private struck(amount: number, by?: Attacker): void {
    const before = this.session.record.health;
    const died = this.session.damage({ cause: 'creature', amount, by });
    const chapter = TASKS.find((t) => t.id === this.currentTask)?.chapter ?? 0;
    chapterEntry(this.enemies, chapter).damage += died
      ? before
      : before - this.session.record.health;
    const fights = fightEntry(this.enemies, this.currentTask);
    fights.slamsTaken++;
    fights.lowest = Math.min(fights.lowest, died ? 0 : this.session.record.health);
    this.health.lowest = Math.min(this.health.lowest, died ? 0 : this.session.record.health);
    if (died) {
      this.health.died = 'creature';
      this.health.lowest = 0;
      this.fail('died: creature');
    }
  }

  /** Story 2a: one progress outcome as a timeline event (plan 6.3). */
  private noteTimeline(o: ProgressOutcome): void {
    const ms = this.clockMs;
    const unlocks = (recipes: readonly number[], features?: readonly string[]): string =>
      [recipes.length > 0 ? `recipes ${recipes.join(',')}` : '', ...(features ?? [])]
        .filter((t) => t !== '')
        .join('; ');
    switch (o.kind) {
      case 'taskDone':
        this.timeline.push({ ms, kind: 'taskDone', detail: `task ${o.task}` });
        break;
      case 'chapterDone':
        this.timeline.push({ ms, kind: 'chapterDone', detail: `chapter ${o.chapter}` });
        break;
      case 'xp':
        this.timeline.push({ ms, kind: 'xp', detail: `${o.amount}` });
        break;
      case 'firstFind':
        this.timeline.push({ ms, kind: 'firstFind', detail: `block ${o.block}` });
        break;
      case 'levelUp':
        this.timeline.push({ ms, kind: 'levelUp', detail: `level ${o.level}` });
        if (o.recipes.length > 0 || o.features) {
          this.timeline.push({ ms, kind: 'unlocked', detail: unlocks(o.recipes, o.features) });
        }
        break;
      case 'unlocked':
        this.timeline.push({ ms, kind: 'unlocked', detail: unlocks(o.recipes, o.features) });
        break;
    }
  }

  /** Story 2a: a sample of the open chapter's open task count when it changed. */
  noteOpenTasks(): void {
    const story = this.options.story;
    if (!story) return;
    const tables = storyTables(story);
    const progress = this.session.progress;
    const chapter = openChapter(progress, tables);
    const count = chapter
      ? tables.tasks.filter((t) => t.chapter === chapter.id && !progress.done.includes(t.id)).length
      : 0;
    const last = this.openTasks[this.openTasks.length - 1];
    if (last?.count !== count) this.openTasks.push({ ms: this.clockMs, count });
  }

  /** While hunting animals (chapter 6) the bot keeps out of hostile zones (Phase 9 part D). */
  get avoidHostile(): boolean {
    // Story 1a: a story book's tasks are not the adventure's chapters; its hostile camps are
    // the story's own, which its hunt tasks go to. Story 2a: natural camps are kept away from
    // by `avoidZonesNear`.
    if (this.options.story) return this.storyAvoids;
    return (TASKS.find((t) => t.id === this.currentTask)?.chapter ?? 0) <= HUNT_CHAPTER;
  }

  /** Story 2a: a story world with natural camps keeps away from their hostile camps. */
  private get storyAvoids(): boolean {
    return this.options.story !== undefined && this.startCreatures().planner.natural;
  }

  /** Story 2a: makes `id` the task being played (the story bot's tasks); returns the last. */
  beginTask(id: number): number {
    const last = this.currentTask;
    this.currentTask = id;
    return last;
  }

  /** The species the task being played hunts, or 0. */
  private huntedSpecies(): number {
    const tasks = this.options.story ? storyTables(this.options.story).tasks : TASKS;
    const task = tasks.find((t) => t.id === this.currentTask);
    return task?.type === 'hunt' ? task.target : 0;
  }

  /**
   * The hostile camps whose zones the bot keeps out of now: the adventure's rule while
   * `avoidHostile` holds; Story 2a, in story worlds: the natural hostile camps (never the
   * story's own), except those of the species the task being played hunts.
   */
  avoidZonesNear(minX: number, minZ: number, maxX: number, maxZ: number): Camp[] {
    if (!this.avoidHostile) return [];
    if (!this.options.story) return hostileCampsNear(this, minX, minZ, maxX, maxZ);
    const planner = this.startCreatures().planner;
    const out: Camp[] = [];
    const r = HOSTILE_ZONE;
    planner.hostile.campsIn(minX - r, minZ - r, maxX + r, maxZ + r, out);
    const hunted = this.huntedSpecies();
    return out.filter((c) => c.species !== hunted && speciesById(c.species)?.hostile === true);
  }

  /** Story 2a: moves that ended inside a natural hostile camp's zone the bot avoids. */
  readonly zoneVisits: { task: number; camp: number; x: number; z: number }[] = [];
  zoneVisitCount = 0;

  /** Story 2a: counts a move into the zone of a camp the bot keeps away from. */
  private noteZone(x: number, z: number): void {
    if (!this.storyAvoids) return;
    const camp = this.avoidZonesNear(x, z, x, z).find((c) => inHostileZone([c], x, z));
    if (camp) this.zoneVisitCount++;
    if (camp && this.zoneVisits.length < ZONE_VISITS_KEPT) {
      this.zoneVisits.push({ task: this.currentTask, camp: camp.id, x, z });
    }
  }

  /**
   * Story 2a: before `goTo`'s straight way, a way round the zones the bot keeps away from:
   * while the line to the target crosses a zone (the target and the bot outside it), first to
   * a surface cell beside the zone, on the side nearer the line.
   */
  private detourZones(target: Cell, depth = 0): void {
    if (!this.storyAvoids || depth >= DETOUR_DEPTH) return;
    const [x, , z] = this.cell;
    const [tx, , tz] = target;
    const zones = this.avoidZonesNear(
      Math.min(x, tx),
      Math.min(z, tz),
      Math.max(x, tx),
      Math.max(z, tz),
    );
    if (zones.length === 0 || inHostileZone(zones, x, z) || inHostileZone(zones, tx, tz)) return;
    let first: Camp | null = null;
    let firstT = Infinity;
    const dx = tx - x;
    const dz = tz - z;
    const len2 = dx * dx + dz * dz;
    if (len2 === 0) return;
    for (const c of zones) {
      // The closest point of the line to the camp's centre.
      const t = Math.max(0, Math.min(1, ((c.x - x) * dx + (c.z - z) * dz) / len2));
      const d = Math.hypot(x + dx * t - c.x, z + dz * t - c.z);
      if (d <= HOSTILE_ZONE + DETOUR_CLEAR && t < firstT) [first, firstT] = [c, t];
    }
    if (!first) return;
    const len = Math.sqrt(len2);
    // The perpendicular on the side of the line the camp's centre is not on.
    const side = (first.x - x) * dz - (first.z - z) * dx >= 0 ? -1 : 1;
    const nx = (-dz / len) * side;
    const nz = (dx / len) * side;
    for (const reach of [HOSTILE_ZONE + DETOUR_CLEAR * 2, HOSTILE_ZONE * 2]) {
      for (const sign of [1, -1]) {
        const wx = Math.round(first.x + nx * sign * reach);
        const wz = Math.round(first.z + nz * sign * reach);
        if (inHostileZone(zones, wx, wz) || this.underWater(wx, wz)) continue;
        const way = this.topOf(wx, wz);
        this.detourZones(way, depth + 1);
        this.goTo(way, () => false, false);
        this.detourZones(target, depth + 1);
        return;
      }
    }
  }

  /** The standing cell above the top solid block of a column. */
  topOf(x: number, z: number): Cell {
    for (let y = WORLD_HEIGHT - 2; y > 0; y--) {
      if (BLOCK_SOLID[this.block([x, y, z])] === 1) return [x, y + 1, z];
    }
    return [x, 1, z];
  }

  /** Whether the top of a column is water. */
  private underWater(x: number, z: number): boolean {
    const [, y] = this.topOf(x, z);
    return this.block([x, y, z]) === Block.WATER;
  }

  /** Bot time passes standing still: breath, regeneration and the creatures follow. */
  pass(ms: number): void {
    this.clockMs += ms;
    this.noteHealth();
    this.noteStory();
  }

  /**
   * Walks a way `walkTo` found (Phase 9 part C), one cell at a time, from the cell after the
   * one it stands in; steps down fall as usual. `speed`: blocks per second of a step, the walk
   * with the path factor by default; a chase sprints (Balance 1a).
   */
  walkPath(
    path: readonly { x: number; y: number; z: number }[],
    steps = Infinity,
    speed: number = BOT_TIME.walkSpeed / BOT_TIME.pathFactor,
  ): void {
    for (let i = 1; i < path.length && i <= steps; i++) {
      const c = path[i];
      this.moveTo([c.x, c.y, c.z], false, speed);
    }
  }

  /** Generates the chunks a camp at (x, z) needs to wake and its creatures to move. */
  loadAround(x: number, z: number): void {
    const cx = Math.floor(x / 16);
    const cz = Math.floor(z / 16);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (!this.world.hasChunk(cx + dx, cz + dz)) this.world.generate(cx + dx, cz + dz);
      }
    }
  }

  /**
   * A drop from feet `fromY` to the floor the bot stands on now, by the screen's rule:
   * water at the feet on the way resets the highest point, so landing in water is free.
   */
  private noteFall(fromY: number): void {
    const [x, y, z] = this.cell;
    let peak = fromY;
    for (let cy = Math.min(fromY, WORLD_HEIGHT - 1); cy >= y; cy--) {
      if (this.block([x, cy, z]) === Block.WATER) {
        peak = cy;
        break;
      }
    }
    const drop = peak - y;
    if (drop <= 0) return;
    this.health.largestDrop = Math.max(this.health.largestDrop, drop);
    const damage = fallDamage(drop);
    if (damage === 0) return;
    this.health.falls++;
    this.health.fallDamage += damage;
    const entry = this.taskDamage();
    entry.falls++;
    entry.fallDamage += damage;
    this.hurt({ kind: 'hurt', cause: 'fall', blocks: drop });
  }

  /** Walks into a cell: feet and head must be free. Falls to the floor afterwards. */
  private moveTo(
    cell: Cell,
    climbing = false,
    speed: number = BOT_TIME.walkSpeed / BOT_TIME.pathFactor,
  ): void {
    const [x, y, z] = cell;
    if (this.solid(cell) || this.solid([x, y + 1, z])) this.fail(`cell ${x},${y},${z} is not free`);
    const distance = Math.hypot(x + 0.5 - this.pose.x, y - this.pose.y, z + 0.5 - this.pose.z);
    this.clockMs += climbing ? (1000 / BOT_TIME.pillarSpeed) * distance : (1000 * distance) / speed;
    const fromY = this.pose.y;
    this.pose = { x: x + 0.5, y, z: z + 0.5 };
    this.noteSpawnDistance(x, z);
    this.noteGuardedShaft(x, y, z);
    this.noteZone(x, z);
    this.session.notePose(y);
    if (!climbing) {
      this.fall();
      this.noteFall(fromY);
    }
    this.noteHealth();
    this.noteStory();
    this.afterStep?.();
  }

  /** Story 3 H12: what a test player does after a step (it may look round and fight). */
  afterStep: (() => void) | null = null;

  /**
   * Trial 1a: after digging for blocks: down to the floor, then out of its own pit (onto the
   * nearest higher column) if it cannot walk away.
   */
  leavePit(): void {
    this.fall();
    const [x, y, z] = this.cell;
    if (this.walkOn((cx, _y, cz) => Math.hypot(cx - x, cz - z) > PIT_RADIUS, 2000)) return;
    for (let r = 1; r <= PIT_RADIUS; r++) {
      for (const [dx, dz] of [
        [r, 0],
        [-r, 0],
        [0, r],
        [0, -r],
      ]) {
        const top = this.topOf(x + dx, z + dz);
        if (top[1] <= y || this.inProtected(top)) continue;
        this.goTo(top, () => false, false);
        return;
      }
    }
  }

  private fall(): void {
    const [x, start, z] = this.cell;
    let y = start;
    while (y > 0 && !this.solid([x, y - 1, z])) y--;
    if (y === start) return;
    this.pose = { x: x + 0.5, y, z: z + 0.5 };
    this.session.notePose(y);
  }

  /** Puts an item into the hand, moving it into the bar if needed. */
  hold(item: number): void {
    const { slots, selectedSlot } = this.session.record;
    if (slots[selectedSlot]?.item === item) return;
    let slot = slots.findIndex((stack) => stack?.item === item);
    if (slot < 0) this.fail(`no ${itemLabel(item)} to hold`);
    if (slot >= 9) {
      this.submit({ kind: 'moveStack', from: slot, to: 8 });
      slot = 8;
    }
    this.submit({ kind: 'selectSlot', slot });
  }

  /** The best owned tool for a block's class (fastest; for gated blocks one that yields). */
  private bestTool(block: number): number | null {
    const cls = toolClassOf(block);
    if (!cls) return null;
    let best: number | null = null;
    for (const item of TOOL_ITEMS) {
      const tool = toolOf(item);
      if (!tool || tool.class !== cls || this.count(item) === 0) continue;
      if (best === null || (toolOf(best)?.tier ?? 0) < tool.tier) best = item;
    }
    return best;
  }

  /**
   * Throws junk away until `count` of `item` fit. One stack of pillar blocks stays as long
   * as other junk can go.
   */
  private makeRoom(item: number, count = 1): void {
    for (const junk of JUNK) {
      if (fits(this.session.record.slots, item, count)) return;
      if (junk === item) continue;
      const slots = this.session.record.slots;
      const slot = slots.findIndex((s) => s?.item === junk);
      const pillar = PILLAR_BLOCKS.filter((b) => b !== junk).some((b) => this.count(b) > 0);
      if (junk === Block.DIRT && !pillar && slots.filter((s) => s?.item === junk).length < 2) {
        continue;
      }
      if (slot >= 0) this.submit({ kind: 'discard', slot });
    }
    // Several stacks of one junk item.
    for (let guard = 0; guard < 36 && !fits(this.session.record.slots, item, count); guard++) {
      const slot = this.session.record.slots.findIndex(
        (s) => s !== null && JUNK.includes(s.item) && s.item !== item,
      );
      if (slot < 0) this.fail(`no room for ${itemLabel(item)}`);
      this.submit({ kind: 'discard', slot });
    }
  }

  /** Before chapter 8 the bot never stands in a guarded shaft below its collar (9E1 AC9.2). */
  private noteGuardedShaft(x: number, y: number, z: number): void {
    const chapter = TASKS.find((t) => t.id === this.currentTask)?.chapter ?? 0;
    if (chapter >= GUARD_CHAPTER || !campPlanner(this.seed, this.gen).guards.active) return;
    if (inGuardedShaft(this, x, y, z)) chapterEntry(this.enemies, chapter).guardStands++;
  }

  /** The health the bot is full at (Trial 1c: a story may count it by level). */
  get fullHealth(): number {
    return maxHealthOf(this.session.record, this.options.story?.rules);
  }

  /** Trial 1c: whether the story heals by food and a fed fire only, so waiting is pointless. */
  get healsByFire(): boolean {
    return this.options.story?.rules?.fire !== undefined;
  }

  /** Eats one piece of a food (Phase 9 parts C, E1): held, the eating time, `eat`. */
  eat(food: number): void {
    this.hold(food);
    const slot = this.session.record.selectedSlot;
    this.clockMs += EAT_MS;
    this.submit({ kind: 'eat', slot, item: food });
    this.hunting.eats++;
  }

  /** Records how far from the spawn a cell the bot stands in or breaks lies. */
  private noteSpawnDistance(x: number, z: number): void {
    if (this.beyondSafeZone) return;
    const d = Math.hypot(x - this.spawnX, z - this.spawnZ);
    if (this.inTrip) this.maxTripSpawnDistance = Math.max(this.maxTripSpawnDistance, d);
    else this.maxSpawnDistance = Math.max(this.maxSpawnDistance, d);
  }

  /** Breaks a block that lies open and is within reach, with the best tool owned. */
  breakBlock(cell: Cell): void {
    // Kit 1b: never an edit the session would refuse (AC2.12).
    const block = this.block(cell);
    // Trial 1a: a placed block in an open cell may be taken again.
    if (this.refusesEdit(cell, { kind: 'take', block })) {
      this.fail(`block at ${cell.join(',')} is protected`);
    }
    this.noteSpawnDistance(cell[0], cell[2]);
    if (!this.open(cell)) this.fail(`block at ${cell.join(',')} does not lie open`);
    if (!this.withinReach(cell)) this.fail(`block at ${cell.join(',')} is out of reach`);
    const tool = this.bestTool(block);
    if (tool !== null) this.hold(tool);
    const held = this.session.record.slots[this.session.record.selectedSlot]?.item ?? null;
    const drop = dropOf(block, held);
    if (drop) this.makeRoom(drop.item, drop.count);
    const above = this.block([cell[0], cell[1] + 1, cell[2]]);
    if (above === Block.TORCH) this.makeRoom(Block.TORCH);
    if (block === Block.CHEST && this.isLootCell(cell)) this.emptyChest(cell, true);
    this.noteDarkBreak(cell, block);
    const [x, y, z] = cell;
    this.submit({ kind: 'startBreak', x, y, z });
    this.clockMs += breakTimeMs(block, held) ?? 0;
    // The creatures act during the break time; a strike ends the break (as on screen):
    // start again.
    this.noteHealth();
    for (let again = 0; this.session.record.breaking === null; again++) {
      if (again >= 5) this.fail(`breaking at ${cell.join(',')} is interrupted again and again`);
      this.afterStep?.();
      // Whoever struck back in between holds a weapon now.
      if (tool !== null) this.hold(tool);
      this.submit({ kind: 'startBreak', x, y, z });
      this.clockMs += breakTimeMs(block, held) ?? 0;
      this.noteHealth();
    }
    this.submit({ kind: 'break', x, y, z });
    this.broken++;
  }

  /** Whether a generator 4 shaft puts its loot chest into the cell. */
  private isLootCell([x, y, z]: Cell): boolean {
    return getTerrain(this.seed, this.gen).lootAt?.(x, y, z) != null;
  }

  /**
   * Opens a chest within reach, takes everything (junk thrown away first so that it fits)
   * and closes it. Returns what it took. `accidental`: it was in the way (counted).
   */
  private emptyChest(cell: Cell, accidental: boolean): { item: number; count: number }[] {
    const [x, y, z] = cell;
    const state = this.world.getState(x, y, z);
    const stacks = (state?.slots ?? []).filter((s): s is NonNullable<typeof s> => s !== null);
    if (stacks.length === 0) return [];
    if (accidental) this.accidentalLoots++;
    this.submit({ kind: 'openChest', x, y, z });
    this.clockMs += BOT_TIME.actionRepeatMs;
    for (const stack of stacks) this.makeRoom(stack.item, stack.count);
    this.submit({ kind: 'takeAll', x, y, z });
    this.clockMs += BOT_TIME.actionRepeatMs;
    this.submit({ kind: 'closeChest' });
    return stacks.map((s) => ({ item: s.item, count: s.count }));
  }

  /**
   * A loot trip (`--loot`): walks and digs to the chest like to any target, empties it,
   * goes back to where it started and records the time as its own row; the next task's
   * time starts after it.
   */
  private lootTrip(label: string, chest: Cell | null): void {
    const start = this.clockMs;
    if (!chest) {
      this.trips.push({ label, ms: 0, distance: null, items: [] });
      return;
    }
    const from = this.cell;
    this.inTrip = true;
    const [px, , pz] = from;
    const distance = Math.hypot(chest[0] - px, chest[2] - pz);
    // The standing cell in the chamber next to the chest corner.
    const stand: Cell = [chest[0] + 1, chest[1], chest[2] - 1];
    this.goTo(stand, () => this.withinReach(chest) && this.open(chest));
    if (!this.withinReach(chest) || !this.open(chest)) this.fail(`${label}: chest out of reach`);
    const take = this.options.take !== false && this.block(chest) === Block.CHEST;
    const items = take ? this.emptyChest(chest, false) : [];
    // A fetch: back to where the trip started, so the tasks go on from the same place.
    this.goTo(from);
    this.trips.push({ label, ms: this.clockMs - start, distance, items });
    this.inTrip = false;
    this.lastDoneMs = this.clockMs;
  }

  /** The spawn shaft's chest, or the nearest other loot chest within `LOOT_TRIP_RADIUS`. */
  private lootChest(spawnShaft: boolean): Cell | null {
    const terrain = getTerrain(this.seed, this.gen);
    if (!(terrain instanceof TerrainV4)) return null;
    if (spawnShaft) {
      const s = terrain.shafts.spawnShaft();
      if (!s) return null;
      const c = shaftChestCell(s);
      return [c.x, c.y, c.z];
    }
    const [px, , pz] = this.cell;
    const r = LOOT_TRIP_RADIUS;
    let best: Cell | null = null;
    let bestD = Infinity;
    const guards = campPlanner(this.seed, this.gen).guards;
    for (const s of terrain.shafts.shaftsIn(px - r, pz - r, px + r, pz + r)) {
      // A guarded chest is chapter 8's (Phase 9 part E1), never a loot trip's.
      if (s.spawn || guards.campAt(s.x, s.z) !== null) continue;
      const c = shaftChestCell(s);
      const d = Math.hypot(c.x - px, c.z - pz);
      if (d <= r && d < bestD) {
        best = [c.x, c.y, c.z];
        bestD = d;
      }
    }
    return best;
  }

  /** Whether a light source is unlocked for the bot's player. */
  lightSourceUnlocked(): boolean {
    const record = this.session.record;
    return LIGHT_SOURCES.some((r) =>
      recipeUnlocked(r.id, record, this.session.progress, this.unlockTables),
    );
  }

  /**
   * The light (max of sky and block) of the brightest of the six faces of a block. Lights
   * the 3 × 3 chunks around it first, so later edits there keep their light up to date.
   */
  brightestFace([x, y, z]: Cell): number {
    const cx = Math.floor(x / 16);
    const cz = Math.floor(z / 16);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (this.world.getChunk(cx + dx, cz + dz)?.light) continue;
        for (let gz = -1; gz <= 1; gz++) {
          for (let gx = -1; gx <= 1; gx++) {
            if (!this.world.hasChunk(cx + dx + gx, cz + dz + gz)) {
              this.world.generate(cx + dx + gx, cz + dz + gz);
            }
          }
        }
        this.world.light(cx + dx, cz + dz);
      }
    }
    let best = 0;
    for (const [fx, fy, fz] of [
      [x + 1, y, z],
      [x - 1, y, z],
      [x, y + 1, z],
      [x, y - 1, z],
      [x, y, z + 1],
      [x, y, z - 1],
    ] as const) {
      const light = this.world.getLight(fx, fy, fz) ?? 0;
      best = Math.max(best, skyOf(light), blockOf(light));
    }
    return best;
  }

  /** A break the player would do in the dark: no light source yet and every face dim. */
  isDarkBreak(cell: Cell): boolean {
    return !this.lightSourceUnlocked() && this.brightestFace(cell) <= DARK_LIGHT;
  }

  get darkBreaks(): DarkBreaks[] {
    return [...this.dark.values()].map((d) => ({ ...d }));
  }

  private noteDarkBreak(cell: Cell, block: number): void {
    if (!this.isDarkBreak(cell)) return;
    const key = `${this.currentTask}:${block}`;
    const entry = this.dark.get(key);
    if (entry) entry.count++;
    else this.dark.set(key, { task: this.currentTask, block, count: 1 });
  }

  private clear(cell: Cell): void {
    if (this.solid(cell)) this.breakBlock(cell);
  }

  /** Places an item into a cell (Story 1a: also the story bot's `blockAt`). */
  placeAt(cell: Cell, item: number): void {
    if (this.refusesEdit(cell, { kind: 'place', block: item })) {
      this.fail(`cell ${cell.join(',')} is protected`);
    }
    this.hold(item);
    const [x, y, z] = cell;
    this.submit({ kind: 'place', x, y, z, slot: this.session.record.selectedSlot });
    this.clockMs += BOT_TIME.actionRepeatMs;
  }

  /** A free cell next to the player where `block` can stand; cleared if needed. */
  private placeCell(block: number): Cell {
    const here = this.placeCellNear();
    if (here) return here;
    // Somewhere awkward (in a tree, on a pillar): to open ground nearby first.
    const ground = this.standableNear((c) => this.neighbourFor(c) !== null);
    if (ground) {
      this.goTo(ground);
      const there = this.placeCellNear();
      if (there) return there;
    }
    // Underground, with every cell around used: a step into fresh rock, which can be dug.
    for (let attempt = 0; attempt < 4; attempt++) {
      const [x, y, z] = this.cell;
      const dir = (
        [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ] as const
      ).find(
        ([dx, dz]) =>
          this.solid([x + 2 * dx, y, z + 2 * dz]) && this.solid([x + 2 * dx, y - 1, z + 2 * dz]),
      );
      if (!dir) break;
      // Two steps: past what was placed next to the player into rock.
      this.goTo([x + 2 * dir[0], y, z + 2 * dir[1]]);
      const fresh = this.placeCellNear();
      if (fresh) return fresh;
    }
    return this.fail(`no place for ${itemLabel(block)}`);
  }

  /** A free cell next to `from` (feet level) with a solid cube below it, if any. */
  private neighbourFor([x, y, z]: Cell): Cell | null {
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const c: Cell = [x + dx, y, z + dz];
      if (this.block(c) === Block.AIR && isSupport(this.block([c[0], y - 1, c[2]]))) return c;
    }
    return null;
  }

  /** The nearest cell on the ground (no leaves, logs or water under it) that `ok` accepts. */
  private standableNear(ok: (c: Cell) => boolean, radius = 12): Cell | null {
    const [px, py, pz] = this.cell;
    let best: Cell | null = null;
    let bestCost = Infinity;
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const x = px + dx;
        const z = pz + dz;
        for (let y = Math.min(WORLD_HEIGHT - 3, py + 6); y > Math.max(1, py - 32); y--) {
          const below = this.block([x, y - 1, z]);
          if (!isSupport(below) || below === Block.LEAVES || below === Block.LOG) continue;
          if (this.solid([x, y, z]) || this.solid([x, y + 1, z])) continue;
          if (this.block([x, y, z]) === Block.WATER) continue;
          const cost = Math.hypot(dx, dz) + Math.abs(y - py) * 2;
          if (cost < bestCost && ok([x, y, z])) [best, bestCost] = [[x, y, z], cost];
          break;
        }
      }
    }
    return best;
  }

  private placeCellNear(): Cell | null {
    const [px, py, pz] = this.cell;
    const around: Cell[] = [];
    for (const dy of [0, 1, -1]) {
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [-1, -1],
        [1, -1],
        [-1, 1],
      ]) {
        around.push([px + dx, py + dy, pz + dz]);
      }
    }
    // Trial 1g: beside a protected place only the cells outside it will do.
    const fitsHere = (c: Cell): boolean =>
      !this.inProtected(c) &&
      !this.solid(c) &&
      this.block(c) !== Block.TORCH &&
      this.block(c) !== Block.WATER &&
      isSupport(this.block([c[0], c[1] - 1, c[2]])) &&
      this.withinReach(c);
    const free = around.find(fitsHere);
    if (free) return free;
    // Dig a side cell at the feet free; the block below it carries the new one.
    for (const c of around.slice(0, 4)) {
      // Never a protected one: the session would refuse the break (Story 3 H6, night run 19).
      if (this.refusesEdit(c, { kind: 'take', block: this.block(c) })) continue;
      if (this.solid(c) && isSupport(this.block([c[0], c[1] - 1, c[2]])) && this.open(c)) {
        this.breakBlock(c);
        if (fitsHere(c)) return c;
      }
    }
    return null;
  }

  // --- moving ----------------------------------------------------------------------------

  /** One block up: clear the head room, jump, place a block under the feet. */
  private pillarUp(): void {
    const [x, y, z] = this.cell;
    this.clear([x, y + 2, z]);
    let item = PILLAR_BLOCKS.find((b) => this.count(b) > 0);
    if (item === undefined) {
      this.obtain(Block.DIRT, 4);
      this.goTo([x, y, z]);
      item = PILLAR_BLOCKS.find((b) => this.count(b) > 0);
      if (item === undefined) this.fail('no blocks for a pillar');
    }
    // A torch in the feet cell (the bot's own, or a mine shaft's) is taken first: a block
    // cannot be placed into its cell.
    if (this.block([x, y, z]) === Block.TORCH) this.breakBlock([x, y, z]);
    this.moveTo([x, y + 1, z], true);
    this.placeAt([x, y, z], item);
  }

  /**
   * Walks and digs towards a cell, one step at a time: along the larger horizontal
   * distance first, down by a staircase, up by stepping on blocks or a pillar. Stops early
   * when `done` says so.
   */
  goTo(target: Cell, done: () => boolean = () => false, detour = true): void {
    const [tx, ty, tz] = target;
    // Kit 1b: out of a protected zone on foot first (through its gate); the straight way
    // below digs, and never in a protected cell (`breakBlock` fails then).
    if (!done()) this.leaveProtected(target);
    // Story 2a: round the natural hostile camps on the way.
    if (detour && !done()) this.detourZones(target);
    // Story 2b: round a template's unbreakable cells (through its doorway).
    if (!done()) this.avoidFixed(target);
    for (let guard = 0; guard < STEP_GUARD; guard++) {
      if (done()) return;
      const [x, y, z] = this.cell;
      if (x === tx && y === ty && z === tz) return;
      if (x !== tx || z !== tz) {
        const alongX = Math.abs(tx - x) >= Math.abs(tz - z);
        const nx = alongX ? x + Math.sign(tx - x) : x;
        const nz = alongX ? z : z + Math.sign(tz - z);
        if (ty < y) {
          // A staircase down.
          this.clear([nx, y + 1, nz]);
          this.clear([nx, y, nz]);
          this.clear([nx, y - 1, nz]);
          this.moveTo([nx, y - 1, nz]);
        } else if (
          this.solid([nx, y, nz]) &&
          !this.solid([nx, y + 1, nz]) &&
          !this.solid([nx, y + 2, nz]) &&
          !this.solid([x, y + 2, z])
        ) {
          // A step up the hill.
          this.moveTo([nx, y + 1, nz]);
        } else {
          this.clear([nx, y + 1, nz]);
          this.clear([nx, y, nz]);
          if (ty > y && this.solid([nx, y + 2, nz]) === false && this.solid([nx, y, nz])) {
            this.moveTo([nx, y + 1, nz]);
          } else {
            this.moveTo([nx, y, nz]);
          }
        }
      } else if (ty < y) {
        this.clear([x, y - 1, z]);
        this.moveTo([x, y - 1, z]);
      } else {
        this.pillarUp();
      }
    }
    this.fail(`no way to ${target.join(',')}`);
  }

  /**
   * Story 2b: when `goTo`'s straight way meets an unbreakable template cell, first on foot to
   * a cell whose straight way is clear (out of a building through its door); if none is near,
   * straight to just before the structure, then on foot round or into it.
   */
  private avoidFixed(target: Cell): void {
    const fixed = this.fixedCells;
    if (!fixed || !fixed.crosses(this.cell, target)) return;
    const clear = (x: number, y: number, z: number): boolean => !fixed.crosses([x, y, z], target);
    if (this.walkOn(clear, 20_000)) return;
    const first = fixed.firstBox(this.cell, target);
    if (!first) return;
    const [bx, bz] = first.before;
    if (bx !== this.cell[0] || bz !== this.cell[2]) this.goTo(this.topOf(bx, bz), () => false);
    this.walkOn(clear, 60_000);
  }

  /**
   * Story 2b: up to the top of its own column when the bot stands below it (in the pit a
   * mine task dug), so a long walk can start. True when it climbed.
   */
  climbOut(): boolean {
    const [x, y, z] = this.cell;
    if (this.topOf(x, z)[1] <= y) return false;
    const open = (cx: number, cy: number, cz: number): boolean => this.topOf(cx, cz)[1] <= cy;
    if (this.walkOn(open, 20_000)) return true;
    // A column without a template's unbreakable cells, nearest first (a pit may lie under a wall).
    const columns: [number, number][] = [];
    for (let dz = -CLIMB_OUT_RADIUS; dz <= CLIMB_OUT_RADIUS; dz++) {
      for (let dx = -CLIMB_OUT_RADIUS; dx <= CLIMB_OUT_RADIUS; dx++) columns.push([dx, dz]);
    }
    columns.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    for (const [dx, dz] of columns) {
      const top = this.topOf(x + dx, z + dz);
      if (this.fixedCells?.inColumn(x + dx, z + dz, y, top[1] + 2)) continue;
      this.goTo(top, () => false, false);
      return true;
    }
    return false;
  }

  /**
   * Story 2b: from far, on the way a walk from near `to` back to the bot takes, followed the
   * other way round (a way out that dropped two blocks cannot be walked back; the bot digs a
   * step there instead of its straight way, which may lead into a lake). `to`'s ring of
   * surface cells within `radius` is tried nearest first. False when no walk joins them.
   */
  walkBack([tx, , tz]: Cell, radius: number, maxCells: number): boolean {
    const [x, y, z] = this.cell;
    const world = { block: this.blockAt };
    for (let r = 0; r <= radius; r += 4) {
      for (const [dx, dz] of [
        [0, 0],
        [r, 0],
        [-r, 0],
        [0, r],
        [0, -r],
      ]) {
        if (r > 0 && dx === 0 && dz === 0) continue;
        const [sx, sy, sz] = this.topOf(tx + dx, tz + dz);
        if (this.block([sx, sy, sz]) === Block.WATER || this.solid([sx, sy + 1, sz])) continue;
        const path: WalkCell[] = [];
        const at = (cx: number, cy: number, cz: number): boolean =>
          cx === x && cy === y && cz === z;
        // Never on top of an unbreakable cell (a wall's top; the drop off it is no way up).
        const fixed = this.fixedCells;
        // Story 2c: and never through the zone of a hostile camp the bot keeps away from
        // (unless it stands in one); the box spans both ends, a little wider.
        const zr = WALK_ZONE_RADIUS;
        const zones = this.avoidZonesNear(
          Math.min(x, sx) - zr,
          Math.min(z, sz) - zr,
          Math.max(x, sx) + zr,
          Math.max(z, sz) + zr,
        );
        const avoid = zones.length > 0 && !inHostileZone(zones, x, z);
        const allowed =
          fixed || avoid
            ? (cx: number, cy: number, cz: number) =>
                !(fixed && fixed.inColumn(cx, cz, cy - 1, cy - 1)) &&
                !(avoid && inHostileZone(zones, cx, cz))
            : undefined;
        const found = walkTo(world, { x: sx, y: sy, z: sz }, at, {
          path,
          maxCells,
          maxDrop: FALL_FREE_BLOCKS,
          allowed,
        });
        if (found === null) continue;
        for (let i = path.length - 2; i >= 0; i--) {
          const c = path[i];
          this.goTo([c.x, c.y, c.z], () => false, false);
        }
        return true;
      }
    }
    return false;
  }

  // --- protected areas (Kit 1b) ---------------------------------------------------------

  /** Whether the story protects a cell now (false outside story worlds). */
  protectedCell([x, y, z]: Cell): boolean {
    return this.session.protectedAt(x, y, z);
  }

  /** Trial 1a: whether the story refuses an edit of a cell (an open cell takes some blocks). */
  refusesEdit([x, y, z]: Cell, edit: CellEdit): boolean {
    return this.session.protectedAt(x, y, z, edit);
  }

  /** Whether standing in a cell touches protection (the feet, the head or the floor). */
  private inProtected([x, y, z]: Cell): boolean {
    return (
      this.protectedCell([x, y, z]) ||
      this.protectedCell([x, y + 1, z]) ||
      this.protectedCell([x, y - 1, z])
    );
  }

  /** Story 3 H12: cells a test player does not walk through of its own will, unless it stands in one. */
  shuns: ((x: number, y: number, z: number) => boolean) | null = null;

  /**
   * The way on foot (`walkTo`, no block broken) to the nearest standing cell `goal` accepts,
   * never dropping more than `FALL_FREE_BLOCKS`; null if none within the search.
   */
  wayTo(
    goal: (x: number, y: number, z: number) => boolean,
    maxCells = 40_000,
    zoneRadius = WALK_ZONE_RADIUS,
    towards?: { readonly x: number; readonly z: number },
  ): WalkCell[] | null {
    const [x, y, z] = this.cell;
    const path: WalkCell[] = [];
    const world = { block: this.blockAt };
    // Story 2a: never into a zone the bot keeps away from (unless it starts in one).
    const r = zoneRadius;
    const zones = this.storyAvoids ? this.avoidZonesNear(x - r, z - r, x + r, z + r) : [];
    const outside =
      zones.length === 0 || inHostileZone(zones, x, z)
        ? undefined
        : (cx: number, _cy: number, cz: number) => !inHostileZone(zones, cx, cz);
    const shuns = this.shuns?.(x, y, z) ? null : this.shuns;
    const allowed = shuns
      ? (cx: number, cy: number, cz: number) =>
          !shuns(cx, cy, cz) && (outside === undefined || outside(cx, cy, cz))
      : outside;
    const found = walkTo(world, { x, y, z }, goal, {
      path,
      maxCells,
      maxDrop: FALL_FREE_BLOCKS,
      allowed,
      towards,
    });
    return found === null ? null : path;
  }

  /** Walks along `wayTo`'s way; false if there is none. */
  walkOn(
    goal: (x: number, y: number, z: number) => boolean,
    maxCells?: number,
    zoneRadius?: number,
    towards?: { readonly x: number; readonly z: number },
  ): boolean {
    const path = this.wayTo(goal, maxCells, zoneRadius, towards);
    if (!path) return false;
    if (this.options.story?.dark) {
      this.startCreatures();
      walkDark(this, path);
    } else {
      this.walkPath(path);
    }
    return true;
  }

  /**
   * Before digging towards `target`: if the bot stands in protection, or the straight way
   * crosses it, it walks to the nearest standing cell outside every protected box.
   */
  leaveProtected(target: Cell | null): void {
    if (!this.session.anyProtection) return;
    const crosses = (c: Cell) => target !== null && this.crossesProtection(c, target);
    if (!this.inProtected(this.cell) && !crosses(this.cell)) return;
    const away = (x: number, y: number, z: number) =>
      !this.inProtected([x, y, z]) && !crosses([x, y, z]);
    if (this.walkOn(away)) return;
    // Trial 1g: from the bottom of its own pit it climbs out first.
    if (this.climbOut() && this.walkOn(away)) return;
    if (this.stepAside(() => this.walkOn(away))) return;
    this.fail(`no way out of the protected area`);
  }

  /**
   * Trial 1g: from an open shaft or a treetop, where no walk starts, straight to open ground
   * beside it until `then` holds; false if it never does.
   */
  stepAside(then: () => boolean): boolean {
    const [x, , z] = this.cell;
    for (let i = 1; i <= ASIDE_TRIES && !this.inProtected(this.cell); i++) {
      for (const [dx, dz] of [
        [-i, 0],
        [0, -i],
        [0, i],
        [i, 0],
      ]) {
        const top = this.topOf(x + dx * PIT_RADIUS, z + dz * PIT_RADIUS);
        if (this.inProtected(top) || this.crossesProtection(this.cell, top)) continue;
        this.goTo(top, () => false, false);
        if (then()) return true;
      }
    }
    return false;
  }

  /**
   * Whether `goTo`'s straight way from `from` to `to` (the longer axis first, one column at
   * a time) passes a protected cell between the lower height minus one and the higher plus
   * two. The target cell itself is not counted.
   */
  crossesProtection(from: Cell, to: Cell): boolean {
    if (!this.session.anyProtection) return false;
    let [x, , z] = from;
    const [tx, ty, tz] = to;
    const lo = Math.min(from[1], ty) - 1;
    const hi = Math.max(from[1], ty) + 2;
    for (let guard = 0; guard < 4096 && (x !== tx || z !== tz); guard++) {
      if (Math.abs(tx - x) >= Math.abs(tz - z)) x += Math.sign(tx - x);
      else z += Math.sign(tz - z);
      for (let y = lo; y <= hi; y++) {
        if (x === tx && y === ty && z === tz) continue;
        if (this.protectedCell([x, y, z])) return true;
      }
    }
    return false;
  }

  // --- skills ----------------------------------------------------------------------------

  /** The nearest natural block that yields `item` with the tools owned now. */
  private findSource(item: number): Cell | null {
    // Kit 1b: the search starts outside any protected zone.
    this.leaveProtected(null);
    const [px, py, pz] = this.cell;
    const tools = [null, ...TOOL_ITEMS.filter((t) => this.count(t) > 0)];
    const yields = new Set(
      NATURAL_BLOCKS.filter((b) => tools.some((t) => dropOf(b, t)?.item === item)),
    );
    if (yields.size === 0) return null;
    let best: Cell | null = null;
    let bestCost = Infinity;
    for (let r = 0; r <= SEARCH_RADIUS; r++) {
      if (r > bestCost) break;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const x = px + dx;
          const z = pz + dz;
          for (let y = Math.max(1, py - 48); y < Math.min(WORLD_HEIGHT - 1, py + 48); y++) {
            const block = this.block([x, y, z]);
            if (!yields.has(block)) continue;
            // Digging down and climbing up cost more than walking.
            const cost = Math.hypot(dx, dz) + Math.abs(y - py) * (y < py ? 1.5 : 2);
            // Never under water: a hole there floods. Kit 1b: never a protected block, nor
            // one whose straight way crosses protection.
            if (
              cost < bestCost &&
              this.block([x, y + 1, z]) !== Block.WATER &&
              !this.protectedCell([x, y, z]) &&
              !this.crossesProtection(this.cell, [x, y, z])
            ) {
              best = [x, y, z];
              bestCost = cost;
            }
          }
        }
      }
    }
    return best;
  }

  /** Gets a tool that makes `block` yield, crafting one if needed. */
  private ensureYield(block: number): void {
    const tools = [null, ...TOOL_ITEMS.filter((t) => this.count(t) > 0)];
    if (tools.some((t) => dropOf(block, t) !== null)) return;
    const cls = toolClassOf(block);
    const options = TOOL_ITEMS.filter((item) => {
      const tool = toolOf(item);
      return tool?.class === cls && dropOf(block, item) !== null && this.recipeFor(item) !== null;
    }).sort((a, b) => (toolOf(a)?.tier ?? 0) - (toolOf(b)?.tier ?? 0));
    if (options.length === 0) this.fail(`no tool for ${itemLabel(block)}`);
    this.obtain(options[0], 1);
  }

  /** Mines one block that yields `item`. */
  mineOne(item: number): void {
    const before = this.count(item);
    // The first natural block that would yield it: get the tool for it first.
    const kinds = NATURAL_BLOCKS.filter((b) =>
      [null, ...TOOL_ITEMS].some((t) => dropOf(b, t)?.item === item),
    );
    if (kinds.length === 0) this.fail(`nothing yields ${itemLabel(item)}`);
    if (!kinds.some((b) => dropOf(b, this.bestTool(b)) !== null)) this.ensureYield(kinds[0]);
    const source = this.findSource(item);
    if (!source) this.fail(`no ${itemLabel(item)} within ${SEARCH_RADIUS} blocks`);
    const kind = this.block(source);
    this.goTo(source, () => this.withinReach(source) && this.open(source));
    if (this.block(source) !== kind) return;
    if (!this.withinReach(source) || !this.open(source)) return;
    this.breakBlock(source);
    if (this.count(item) <= before)
      this.fail(`breaking ${itemLabel(kind)} gave no ${itemLabel(item)}`);
  }

  /** Whether no recipe for the item is open yet. */
  locked(item: number): boolean {
    return this.recipeFor(item) === null;
  }

  /** The unlocked recipe that makes an item (hand and workbench before the furnace). */
  private recipeFor(item: number): Recipe | null {
    const record = this.session.record;
    const options = RECIPES.filter(
      (r) =>
        r.result.item === item &&
        recipeUnlocked(r.id, record, this.session.progress, this.unlockTables),
    );
    return options.find((r) => r.station !== 'furnace') ?? options[0] ?? null;
  }

  /** Natural blocks yield it with a tool the bot owns or can make. */
  private mineable(item: number): boolean {
    return NATURAL_BLOCKS.some((b) => {
      if (dropOf(b, this.bestTool(b))?.item === item) return true;
      return TOOL_ITEMS.some((t) => this.recipeFor(t) !== null && dropOf(b, t)?.item === item);
    });
  }

  /** Has at least `n` of an item: mined if nature yields it, otherwise crafted. */
  obtain(item: number, n: number): void {
    for (let guard = 0; this.count(item) < n; guard++) {
      if (guard > 400) this.fail(`cannot get ${n} ${itemLabel(item)}`);
      if (this.mineable(item)) {
        this.mineOne(item);
        continue;
      }
      const recipe = this.recipeFor(item);
      // No block and no recipe: a hunt drop (Phase 9 part C).
      if (!recipe && speciesDropping(item) !== null) {
        huntFor(this, item, n);
        continue;
      }
      if (!recipe) this.fail(`no way to get ${itemLabel(item)}`);
      this.craftOnce(recipe);
    }
  }

  /** Makes a recipe once: its ingredients, its station, then the craft. */
  craftOnce(recipe: Recipe): void {
    for (const ingredient of recipe.ingredients) this.obtain(ingredient.item, ingredient.count);
    for (const ingredient of recipe.ingredients) {
      if (this.count(ingredient.item) < ingredient.count) {
        // Getting one ingredient used up another (planks for the workbench): again.
        this.obtain(ingredient.item, ingredient.count);
      }
    }
    // Making a station may use up an ingredient (planks of logs): get it again, then the
    // station is checked again (the way to the ingredient may have led away from it).
    for (let round = 0; round < 4; round++) {
      if (recipe.station) this.ensureStation(recipe.station);
      const short = recipe.ingredients.find((i) => this.count(i.item) < i.count);
      if (!short) break;
      if (round === 3) this.fail(`short of ${itemLabel(short.item)} for ${recipe.name}`);
      this.obtain(short.item, short.count);
    }
    this.makeRoom(recipe.result.item, recipe.result.count);
    this.submit({ kind: 'craft', recipe: recipe.id });
    this.clockMs += recipe.station === 'furnace' ? BOT_TIME.smeltMs : BOT_TIME.craftRepeatMs;
  }

  /** A workbench or furnace within reach: placed from the inventory or made first. */
  private ensureStation(station: 'workbench' | 'furnace'): void {
    if (stationsNear(this, this.pose)[station]) return;
    const block = STATION_BLOCKS[station];
    if (this.count(block) === 0) {
      // Take back a station left behind, else make a new one.
      const recipe = this.recipeFor(block);
      if (!recipe) this.fail(`no ${station}`);
      this.craftOnce(recipe);
    }
    // Trial 1g: a hunt may have led into a protected place, where nothing can be set down.
    if (this.inProtected(this.cell)) this.leaveProtected(null);
    const cell = this.placeCell(block);
    this.placeAt(cell, block);
    this.placedStations.push(cell);
  }

  /** Takes back the stations placed for crafting (they travel with the bot). */
  private collectStations(): void {
    while (this.placedStations.length > 0) {
      const cell = this.placedStations.pop() as Cell;
      const block = this.block(cell);
      if (block !== Block.WORKBENCH && block !== Block.FURNACE) continue;
      if (this.withinReach(cell) && this.open(cell)) this.breakBlock(cell);
    }
  }

  /** Places one block of an item next to the player; answers its cell. */
  placeOne(item: number): Cell {
    this.obtain(item, 1);
    const block = getItemDef(item)?.block ?? null;
    if (block === null) this.fail(`${itemLabel(item)} cannot be placed`);
    const cell = this.placeCell(block);
    this.placeAt(cell, item);
    return cell;
  }

  /**
   * Stores `n` of an item in a chest (Phase 8 part B3a2): makes a chest, places it next to
   * itself, opens it, quick moves every stack of the item in, closes it, then breaks it
   * again (the contents come back with it). One `actionRepeatMs` per move.
   */
  storeOne(item: number, n: number): void {
    this.obtain(Block.CHEST, 1);
    this.obtain(item, n);
    const cell = this.placeCell(Block.CHEST);
    this.placeAt(cell, Block.CHEST);
    const [x, y, z] = cell;
    this.submit({ kind: 'openChest', x, y, z });
    this.clockMs += BOT_TIME.actionRepeatMs;
    const slots = this.session.record.slots;
    for (let slot = 0; slot < slots.length; slot++) {
      if (slots[slot]?.item !== item) continue;
      this.submit({ kind: 'quickMove', x, y, z, slot, fromChest: false, item });
      this.clockMs += BOT_TIME.actionRepeatMs;
    }
    this.submit({ kind: 'closeChest' });
    this.breakBlock(cell);
  }

  /** A staircase down until the feet are at `y` or below. */
  digTo(y: number): void {
    for (let guard = 0; this.cell[1] > y; guard++) {
      if (guard > STEP_GUARD) this.fail(`cannot dig down to ${y}`);
      const [x, py, z] = this.cell;
      // The direction whose next step is dry.
      const dirs: [number, number][] = [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ];
      const dry = dirs.find(([dx, dz]) =>
        [py + 1, py, py - 1, py - 2].every((cy) => {
          const c: Cell = [x + dx, cy, z + dz];
          return (
            this.block(c) !== Block.WATER &&
            this.block([c[0], c[1] + 1, c[2]]) !== Block.WATER &&
            this.block([c[0] + 1, c[1], c[2]]) !== Block.WATER &&
            this.block([c[0] - 1, c[1], c[2]]) !== Block.WATER &&
            this.block([c[0], c[1], c[2] + 1]) !== Block.WATER &&
            this.block([c[0], c[1], c[2] - 1]) !== Block.WATER
          );
        }),
      );
      const [dx, dz] = dry ?? dirs[guard % 4];
      this.goTo([x + dx, py - 1, z + dz]);
    }
  }

  /** Up to feet `y`: walking up a hill nearby, else a pillar of blocks. */
  climbTo(y: number): void {
    const [px, py, pz] = this.cell;
    let hill: Cell | null = null;
    let bestCost = Infinity;
    for (let dz = -24; dz <= 24; dz++) {
      for (let dx = -24; dx <= 24; dx++) {
        const x = px + dx;
        const z = pz + dz;
        let top = -1;
        for (let cy = WORLD_HEIGHT - 2; cy > 0; cy--) {
          const id = this.block([x, cy, z]);
          if (id !== Block.AIR && id !== Block.LEAVES && id !== Block.LOG) {
            top = cy;
            break;
          }
        }
        if (top + 1 < y || this.block([x, top, z]) === Block.WATER) continue;
        const cost = Math.hypot(dx, dz) + Math.max(0, top + 1 - py) * 0.5;
        if (cost < bestCost) [hill, bestCost] = [[x, top + 1, z], cost];
      }
    }
    // A hill is worth it only if walking there beats a pillar.
    if (hill && bestCost < (y - py) * 2) this.goTo(hill, () => this.cell[1] >= y);
    for (let guard = 0; this.cell[1] < y; guard++) {
      if (guard > WORLD_HEIGHT) this.fail(`cannot climb to ${y}`);
      this.pillarUp();
    }
  }

  // --- the book ------------------------------------------------------------------------------

  private taskDone(task: Task): boolean {
    return this.session.progress.done.includes(task.id);
  }

  /** One task by its type's skill (plan 5.10). A new task type needs one new case here. */
  runTask(task: Task): void {
    for (let guard = 0; !this.taskDone(task); guard++) {
      if (guard > 200) this.fail(`task "${english(task.label)}" does not finish`);
      switch (task.type) {
        case 'mine':
          this.mineOne(task.target);
          break;
        case 'craft': {
          const recipe = this.recipeFor(task.target);
          if (!recipe) this.fail(`"${english(task.label)}": the recipe is locked`);
          this.craftOnce(recipe);
          break;
        }
        case 'place':
          this.placeOne(task.target);
          break;
        case 'reachBelow':
          this.digTo(task.target);
          break;
        case 'reachAbove':
          this.climbTo(task.target);
          break;
        case 'store':
          this.storeOne(task.target, task.count - countOf(this.session.progress, task));
          break;
        case 'hunt':
          // A hostile species is fought (Phase 9 part D), a guard in its chamber (9E1).
          if (task.target === SpeciesId.CRAGKEEPER) fightGuard(this);
          else if (speciesById(task.target)?.hostile) fightOne(this, task.target);
          else huntOne(this, task.target);
          break;
      }
      eatIfLow(this);
    }
    this.collectStations();
  }

  /** The task the run ended at, if the world cannot give it (`BotRun.stoppedAt`). */
  stoppedAt: { task: number; text: string } | null = null;
  /** The tier of the Cragkeeper defeated (`BotRun.guardTier`). */
  guardTier: number | null = null;

  /** Plays the open chapter's tasks in table order until the book is complete. */
  play(): void {
    const loot = this.options.loot === true;
    if (loot) this.lootTrip('Loot trip 1', this.lootChest(true));
    let secondTrip = false;
    for (let guard = 0; guard < 100; guard++) {
      const chapter = openChapter(this.session.progress);
      if (!chapter) return;
      if (loot && !secondTrip && chapter.id === LOOT_TRIP_CHAPTER) {
        secondTrip = true;
        this.lootTrip('Loot trip 2', this.lootChest(false));
      }
      const task = TASKS.find((t) => t.chapter === chapter.id && !this.taskDone(t));
      if (!task) return;
      // A task this world cannot give ends the run, as it ends a player's book.
      const unavailable = unavailableText(task, this.gen.version);
      if (unavailable !== null) {
        this.stoppedAt = { task: task.id, text: unavailable };
        return;
      }
      if (chapter.id >= HUNT_CHAPTER) this.beyondSafeZone = true;
      this.currentTask = task.id;
      if (RADAR_CHECK_TASKS.includes(task.id)) this.checkRadar(task);
      if (task.id === PLACE_CHECK_TASK && this.places.hasPlaces) this.checkPlaces(task);
      try {
        this.runTask(task);
      } catch (e) {
        if (e instanceof BotError) throw new BotError(`"${english(task.label)}": ${e.message}`);
        throw e;
      }
    }
  }

  /**
   * The radar's nearest vein of the task's kind, with every chunk within its radius
   * generated, against the nearest ore block of a brute-force scan of those chunks.
   */
  checkRadar(task: Task): void {
    const focus = focusOf(task);
    const kind = focus === null ? undefined : layerByKey(focus);
    if (!kind) return;
    const fx = Math.floor(this.pose.x);
    const fy = Math.floor(this.pose.y);
    const fz = Math.floor(this.pose.z);
    const reach = RADAR_RADIUS + 2;
    for (let cz = Math.floor((fz - reach) / 16); cz <= Math.floor((fz + reach) / 16); cz++) {
      for (let cx = Math.floor((fx - reach) / 16); cx <= Math.floor((fx + reach) / 16); cx++) {
        if (!this.world.hasChunk(cx, cz)) this.world.generate(cx, cz);
      }
    }
    const scan = scanRadar({
      index: this.veins,
      x: fx,
      y: fy,
      z: fz,
      probe: worldProbe(this.world),
      kinds: [kind],
      perKind: 1,
      radius: RADAR_RADIUS,
      farRadius: RADAR_FAR_RADIUS,
    });
    const first = scan.entries[0];
    const radar = first ? { dx: first.dx, dy: first.dy, dz: first.dz, dist: first.dist } : null;
    let best: NearestOre | null = null;
    const r2 = RADAR_RADIUS * RADAR_RADIUS;
    for (let dz = -RADAR_RADIUS; dz <= RADAR_RADIUS; dz++) {
      for (let dx = -RADAR_RADIUS; dx <= RADAR_RADIUS; dx++) {
        if (dx * dx + dz * dz > r2) continue;
        for (let y = 0; y < WORLD_HEIGHT; y++) {
          if (this.world.getBlock(fx + dx, y, fz + dz) !== kind.block) continue;
          const dy = y - fy;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (best === null || closerOre(d2, dx, dy, dz, best)) {
            best = { dx, dy, dz, dist: Math.sqrt(d2) };
          }
        }
      }
    }
    this.radarChecks.push({ task: task.id, kind: kind.key, radar, bruteForce: best });
  }

  /**
   * Per place kind the radar's nearest place (in range, else beyond up to the far radius)
   * against a brute-force search of `placesIn` over the far radius with the same rule.
   */
  checkPlaces(task: Task): void {
    const fx = Math.floor(this.pose.x);
    const fy = Math.floor(this.pose.y);
    const fz = Math.floor(this.pose.z);
    const terrain = getTerrain(this.seed, this.gen);
    const far = RADAR_PLACE_FAR_RADIUS;
    const all: Place[] = [];
    terrain.placesIn?.(fx - far, fz - far, fx + far, fz + far, all);
    // Camps come from the camp planner, not `placesIn` (their agreement:
    // `placesAgreement.slow.test.ts`).
    const kinds = PLACE_LAYERS.filter(
      (k) => k.key !== 'camp' && (k.key !== 'chest' || this.places.hasChests),
    );
    for (const kind of kinds) {
      const scan = scanRadar({
        index: this.veins,
        x: fx,
        y: fy,
        z: fz,
        probe: worldProbe(this.world),
        kinds: [kind],
        perKind: 1,
        radius: RADAR_RADIUS,
        farRadius: RADAR_FAR_RADIUS,
        places: this.places,
        placesPerKind: 1,
        placeFarRadius: far,
      });
      const entry = scan.entries[0];
      const beyond = scan.beyond[0];
      const radar: NearestPlace | null = entry
        ? { dx: entry.dx, dy: entry.dy, dz: entry.dz, dist: entry.dist }
        : beyond
          ? { dx: beyond.dx, dy: null, dz: beyond.dz, dist: beyond.dist }
          : null;
      let inRange: { place: Place; d2: number } | null = null;
      let anywhere: { place: Place; d2: number } | null = null;
      for (const place of all) {
        if (place.kind !== kind.key) continue;
        const dx = place.x - fx;
        const dy = place.y - fy;
        const dz = place.z - fz;
        const d2 = dx * dx + dy * dy + dz * dz;
        const better = (than: { place: Place; d2: number } | null): boolean =>
          than === null ||
          closerOre(d2, dx, dy, dz, {
            dx: than.place.x - fx,
            dy: than.place.y - fy,
            dz: than.place.z - fz,
            dist: 0,
          });
        if (dx * dx + dz * dz <= RADAR_RADIUS * RADAR_RADIUS) {
          if (better(inRange)) inRange = { place, d2 };
        } else if (d2 <= far * far && better(anywhere)) {
          anywhere = { place, d2 };
        }
      }
      const pick = inRange ?? anywhere;
      let bruteForce: NearestPlace | null = null;
      let block: number | null = null;
      if (pick) {
        const { place, d2 } = pick;
        bruteForce = {
          dx: place.x - fx,
          dy: inRange ? place.y - fy : null,
          dz: place.z - fz,
          dist: Math.sqrt(d2),
        };
        // From the generator, so the bot's world (and its later choices) stay as they were.
        const cx = Math.floor(place.x / 16);
        const cz = Math.floor(place.z / 16);
        const blocks = terrain.generateChunk(cx, cz);
        block = blocks[place.x - cx * 16 + (place.z - cz * 16) * 16 + place.y * 256];
      }
      this.placeChecks.push({ task: task.id, kind: kind.key, radar, bruteForce, block });
    }
  }

  /** Every recipe can be crafted by the player now. */
  allUnlocked(): boolean {
    const record = this.session.record;
    return RECIPES.every((r) =>
      recipeUnlocked(r.id, record, this.session.progress, this.unlockTables),
    );
  }

  get level(): number {
    return levelOf(this.session.record.xp);
  }

  // `stationsNear` reads blocks through this.
  getBlock(x: number, y: number, z: number): number {
    return this.block([x, y, z]);
  }
}

/** One run of the bot on a world (plan 5.10). Never throws: a failure is in `error`. */
export function runBot(seed: number, gen: WorldGen, options: BotOptions = {}): BotRun {
  const bot = new Bot(seed, gen, options);
  let error: string | null = null;
  try {
    bot.play();
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  return {
    seed,
    gen,
    completed: error === null && openChapter(bot.session.progress) === null,
    error,
    stoppedAt: bot.stoppedAt,
    guardTier: bot.guardTier,
    tasks: bot.tasks,
    levelUps: bot.levelUps,
    totalMs: bot.clockMs,
    actions: bot.actions,
    broken: bot.broken,
    allUnlocked: bot.allUnlocked(),
    lightErrors: bot.world.verifyLight(),
    darkBreaks: bot.darkBreaks,
    radarAtMs: bot.tasks.find((t) => t.id === radarTask())?.atMs ?? null,
    radarUnlocked: featureUnlocked('radar', bot.session.record, bot.session.progress),
    radar: bot.radarChecks,
    places: bot.placeChecks,
    accidentalLoots: bot.accidentalLoots,
    trips: bot.trips,
    maxSpawnDistance: bot.maxSpawnDistance,
    maxTripSpawnDistance: bot.maxTripSpawnDistance,
    health: bot.health,
    hunting: bot.hunting,
    enemies: bot.enemies,
    recipesCrafted: bot.session.record.crafted,
  };
}

/** The radar's order: (d², dy, dx, dz) lexicographically. */
function closerOre(d2: number, dx: number, dy: number, dz: number, than: NearestOre): boolean {
  const t2 = than.dx * than.dx + than.dy * than.dy + than.dz * than.dz;
  if (d2 !== t2) return d2 < t2;
  if (dy !== than.dy) return dy < than.dy;
  if (dx !== than.dx) return dx < than.dx;
  return dz < than.dz;
}

/** The task that unlocks the radar (null if it is on a level). */
function radarTask(): number | null {
  const unlock = FEATURE_UNLOCKS.find((u) => u.feature === 'radar')?.unlock;
  return unlock && 'task' in unlock ? unlock.task : null;
}

/** Estimated player minutes for a bot time (plan 5.10). */
export function playerMinutes(botMs: number): number {
  return (botMs * BOT_TIME.humanFactor) / 60_000;
}
