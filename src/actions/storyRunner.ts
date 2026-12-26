// The story step shared by the local session and a room's host (Story rooms a): settles, reads, protection.
import {
  FIRE_NEAR_BLOCKS,
  FIRE_NEAR_HEIGHT,
  PLATE_FOOT_HEIGHT,
  REST_MORNING_TIME,
  STORY_TRIGGER_PASSES,
} from '../game/config';
import { ringOf } from '../creatures/species';
import { HINT_LEVELS, hintFlag, hintLevelsOpen } from '../progress/guide';
import type { WorldProgress } from '../progress/progress';
import { PROGRESS_TABLES, type ProgressTables } from '../progress/tables';
import {
  type AppearingChange,
  AppearingBlocks,
  type StoryAppearing,
  appearingCells,
} from '../story/appearing';
import {
  type Area,
  AreaIndex,
  type CellEdit,
  type ProtectionLookup,
  nearArea,
  normalBox,
  outlinedAreas,
} from '../story/areas';
import { layoutOf } from '../story/baseLayout';
import { type PlacedStoryCamp, type StoryCamp, campOfId, storyCampsHolding } from '../story/camps';
import {
  FIRE_HINT_FLAG,
  FIRE_NEAR_SAID_FLAG,
  FIRE_NEAR_USED_FLAG,
  FIRE_PIECE_FLAG,
  fireKindFlag,
  FOOD_LOST_FLAG,
  MIDNIGHT_COLD_FLAG,
  MIDNIGHT_DONE_FLAG,
  ROAD_ENDED_FLAG,
  SLEEP_PART_FLAG,
  campBeatenFlag,
  roadFlag,
  seenFlag,
} from '../story/flags';
import {
  type AreaLookup,
  type BlockLookup,
  type Condition,
  type ConditionContext,
  type CrowdLookup,
  type LightLookup,
  NO_AREAS,
  type PlaceLookup,
  type PlateLookup,
  STORY_GENERATOR,
  eachCondition,
  evalCondition,
} from '../story/conditions';
import { type StoryFeed, feedAt } from '../story/feeds';
import { type StoryOneFlame, cupsGoingOut } from '../story/flames';
import { type LightSource, StoryLights } from '../story/lights';
import { type StoryLayout, inPlacement } from '../story/layout';
import { type LeverWay, type StoryLever, StoryLevers } from '../story/levers';
import {
  type FireStop,
  type Journey,
  type RoadReader,
  type RoadState,
  type StoryFireRoad,
  burningStops,
  roadState,
  stopAt,
  stopCell,
} from '../story/fireRoad';
import { type LockUse, type StoryLock, lockUseAt } from '../story/locks';
import { StoryPlaces } from '../story/places';
import type { StoryRules } from '../story/rules';
import { MIDNIGHT, type MidnightHold, type MidnightValues, restUntil } from '../story/midnight';
import type { CreatureGround } from '../creatures/ground';
import { isNight } from '../health/rest';
import { type StandReader, travelStand } from '../health/respawn';
import { type Attacker, type DamageCause, heal } from '../health/health';
import { maxHealthOf } from '../health/maxHealth';
import { SignIndex, type SignView, signVariant, signView } from '../story/signs';
import { type Story, storyTables } from '../story/story';
import type { Cell3 } from '../story/templates/template';
import { ROAD_ENDED, type TellCode, tellsOfDeath } from '../story/tells';
import { deathRecord, lessonDue } from '../story/lessons';
import {
  type StoryState,
  type StoryStep,
  type Trigger,
  applyFlags,
  loadedState,
  stepStory,
} from '../story/triggers';
import { Block, isSolid } from '../world/blocks';
import type { BlockState } from '../world/blockState';
import { type KeepsakePlace, keepsakePlaces } from './keepsakes';
import type { GameMode, PlayerRecord } from './playerRecord';

/**
 * What a session needs to run a story (Kit 1a): its triggers and areas, its book's tables,
 * the world's saved flags and generator, the spawn (for `playerRing`) and the start time of
 * day. Without it a session has no flags and its story step does nothing.
 */
export interface SessionStory {
  readonly triggers: readonly Trigger[];
  readonly areas: AreaLookup;
  readonly tables: ProgressTables;
  readonly flags: readonly string[];
  readonly gen: number;
  readonly spawn: { readonly x: number; readonly z: number };
  readonly time: number;
  /** The story's protected areas (Kit 1b); absent: nothing is protected. */
  readonly zones?: ProtectionLookup;
  /** The story's signs by cell (Kit 1c); absent: every sign reads "Nothing is written here." */
  readonly signs?: SignIndex;
  /** Story 1a: the story's layout, for markers named by `blockAt`; absent: cells only. */
  readonly layout?: StoryLayout;
  /** Story rooms a: the story's camps (a room's host holds them); absent: none. */
  readonly camps?: readonly StoryCamp[];
  /** Camp 1b: false refuses `rest` (a story without campfires); absent: allowed. */
  readonly campfires?: boolean;
  /** Trial 1a: the story's appearing blocks (needs `layout`); absent: none. */
  readonly appearing?: readonly StoryAppearing[];
  /** Story 3 H4: the cells that take a block (needs `layout`); absent: none. */
  readonly feeds?: readonly StoryFeed[];
  /** Story 3 A2: cups of which one burns at a time. */
  readonly oneFlame?: readonly StoryOneFlame[];
  /** Story 3 H5: the closed places somebody has to come near (`Story.outlinesSeen`). */
  readonly outlined?: readonly Area[];
  /** Story 3 H5: burning lamps come off by hand (`Story.handLamps`). */
  readonly handLamps?: true;
  /** Story 3 H5: the levers (needs `layout`); absent: a lever does nothing. */
  readonly levers?: readonly StoryLever[];
  /** Story 3 A1: the locks (needs `layout`); absent: none. */
  readonly locks?: readonly StoryLock[];
  /** Story 3 A3: the bowls a player travels between (needs `layout`); absent: none. */
  readonly fireRoad?: StoryFireRoad;
  /** Trial 1a: the story's own body rules; absent: the adventure's. */
  readonly rules?: StoryRules;
  /** Story 3 H4: other values for the sleep that ends at midnight (tests, `homeRun`). */
  readonly midnight?: MidnightValues;
  /** Story 3 H1: the story's keepsakes with their chests' cells; absent: none. */
  readonly keepsakes?: readonly KeepsakePlace[];
  /**
   * Story rooms a: the whole story state to go on from (a room opening or closing hands it
   * across, decision 12); absent: `loadedState` of `flags` (after a load).
   */
  readonly state?: StoryState;
}

/** One player as a story condition sees it: its feet and its record (Story rooms a). */
export interface StoryPlayer {
  readonly feet: { readonly x: number; readonly y: number; readonly z: number };
  readonly record: PlayerRecord;
  /** Story 3 A2: it lies dead and has not woken yet: nobody for `anyIn`. */
  readonly dead?: boolean;
}

const NO_CELLS: readonly Cell3[] = [];
const NO_CHANGES: readonly AppearingChange[] = Object.freeze([]);

/** The session's side of a story context: the world's mode and its book now. */
export interface StoryEnv {
  mode(): GameMode;
  progress(): WorldProgress;
  /**
   * Trial 1a: the block of a story cell, also in a chunk that is not loaded (null: unknown);
   * absent: no plate is ever pressed by a block.
   */
  cell?(x: number, y: number, z: number): number | null;
  /** Trial 1a: whether the cell's block was placed (an edit of the world); absent: never. */
  placed?(x: number, y: number, z: number): boolean;
  /** Story 3 H3: the world's recorded edits, by chunk; absent: nothing was ever placed. */
  edits?(): ReadonlyMap<string, ReadonlyMap<number, number>> | undefined;
  /** Story 3 A3: the world's stored block states, by chunk; absent: no chest was ever changed. */
  states?(): ReadonlyMap<string, ReadonlyMap<number, BlockState>> | undefined;
  /** Story 3 A3: the blocks of any cell as they are or would be, for one question; absent: no journeys. */
  land?(): StandReader;
  /** Story 3 A2: the worlds that may know a cell's light, the first to ask first; absent: none. */
  readonly lights?: readonly LightSource[];
}

/** A block given to a cell that takes it (Story 3 H4). */
export interface FedCell {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly block: number;
}

/** What a night gave one player (Story 3 H3). */
export interface Slept {
  readonly record: PlayerRecord;
  readonly tells: readonly TellCode[];
}

/** What a sleep brought everybody, and when they wake (a time of day). */
export interface Night {
  readonly slept: readonly Slept[];
  readonly step: StoryStep | null;
  readonly time: number;
}

/** An accepted read's answer: the sign's view and variant (null: no entry), its flags. */
export interface StoryRead {
  readonly view: SignView | null;
  /** The variant index (−1: "Nothing is written here."); null for a sign without an entry. */
  readonly index: number | null;
  /** The newest word on a slate's second page (index into `Story.newest`); null or absent: no such page. */
  readonly newest?: number | null;
  /** The sign's `sets` as a flag step; null if they changed nothing. */
  readonly step: StoryStep | null;
}

/**
 * The condition context of one player in a story world (or with `config` null, a world
 * without a story): the player's feet, record and ring; the world's flags, time and book.
 */
export function storyConditionContext(
  config: SessionStory | null,
  mode: GameMode,
  progress: WorldProgress,
  player: StoryPlayer,
  flags: ReadonlySet<string>,
  time: number,
  blocks?: BlockLookup,
  plates?: PlateLookup,
  places?: PlaceLookup,
  light?: LightLookup,
  crowd?: CrowdLookup,
): ConditionContext {
  const spawn = config?.spawn ?? { x: 0, z: 0 };
  const feet = player.feet;
  return {
    progress: mode === 'gathering' ? progress : null,
    tables: config?.tables ?? PROGRESS_TABLES,
    record: player.record,
    tracked: null,
    mode,
    gen: config?.gen ?? 0,
    feet,
    playerRing: ringOf(Math.hypot(feet.x - spawn.x, feet.z - spawn.z)),
    spawn,
    inRoom: false,
    inventory: player.record.slots,
    flags,
    time,
    areas: config?.areas ?? NO_AREAS,
    blocks,
    plates,
    places,
    light,
    crowd,
  };
}

/**
 * Whether a cell is protected for a context (Kit 1b): in an area whose `protect` holds.
 * False without zones. `edit` (Trial 1a): the edit asked for, which an open cell allows; only
 * what was `placed` may be taken from one.
 */
export function protectedFor(
  config: SessionStory | null,
  ctx: ConditionContext,
  x: number,
  y: number,
  z: number,
  edit?: CellEdit,
  placed?: (x: number, y: number, z: number) => boolean,
): boolean {
  const zones = config?.zones;
  if (!zones || !zones.anyProtect) return false;
  const allowed = edit?.kind === 'take' && !placed?.(x, y, z) ? undefined : edit;
  return zones.protectedAt(x, y, z, (rule: Condition) => evalCondition(rule, ctx), allowed);
}

/**
 * A `SessionStory` of a story with the world's flags (tests, the guest's screen and later
 * the shell): its areas (also its zones), tables, signs, layout and camps; the spawn is its
 * start.
 */
export function sessionStoryOf(
  story: Story,
  flags: readonly string[] = [],
  time: number = story.time,
): SessionStory {
  const layout = layoutOf(story);
  const index = new AreaIndex(layout.areas);
  return {
    triggers: story.triggers,
    areas: index,
    zones: index,
    tables: storyTables(story),
    flags,
    gen: STORY_GENERATOR,
    spawn: { x: layout.start[0], z: layout.start[2] },
    time,
    signs: new SignIndex(story.signs ?? [], layout, story.newest),
    layout,
    camps: story.camps ?? [],
    ...(story.campfires === false ? { campfires: false } : {}),
    ...(story.appearing ? { appearing: story.appearing } : {}),
    ...(story.feeds ? { feeds: story.feeds } : {}),
    ...(story.oneFlame ? { oneFlame: story.oneFlame } : {}),
    ...(story.levers ? { levers: story.levers } : {}),
    ...(story.locks ? { locks: story.locks } : {}),
    ...(story.fireRoad ? { fireRoad: story.fireRoad } : {}),
    ...(story.handLamps ? { handLamps: story.handLamps } : {}),
    ...(story.outlinesSeen ? { outlined: outlinedAreas(layout.areas) } : {}),
    ...(story.rules ? { rules: story.rules } : {}),
    ...(story.keepsakes ? { keepsakes: keepsakePlaces(story) } : {}),
  };
}

/**
 * The story of a world (Story rooms a, decision 2): its state, the settle loop over the
 * players, sign reads, the lab's flag door and protection. Sessions call it; it never
 * reports anything itself. `LocalSession` and `HostSession` construct it (`pipeline.test.ts`).
 */
export class StoryRunner {
  private current: StoryState;
  /** The time of day the next settle and every action are judged at. */
  time: number;
  /** Trial 1a: every player's feet at the last settle, for the plates and appearing blocks. */
  private standing: readonly StoryPlayer['feet'][] = [];
  /** Story 3 A2: those of them who live. */
  private living: readonly StoryPlayer['feet'][] = [];
  private readonly crowd: CrowdLookup = {
    anyIn: (area) =>
      this.living.some((f) =>
        this.config.areas.contains(area, Math.floor(f.x), Math.floor(f.y), Math.floor(f.z)),
      ),
  };
  private readonly lights: StoryLights | undefined;
  /** Story 3 A2: whether a trigger reads the light, which changes without anybody's action. */
  readonly readsLight: boolean;
  private readonly appearing: AppearingBlocks | null;
  /** The cells of the story's appearing blocks, as `x,y,z`. */
  private readonly shown: ReadonlySet<string>;
  /** Story 3 H5: the story's levers; null: none. */
  private readonly levers: StoryLevers | null;
  /** Story 3 H3: the answers of `covered` and `blockIn`. */
  private readonly places: StoryPlaces | null;
  /** Story 3 H4: until when nothing comes near after the waking at midnight (session clock; not saved). */
  private calmUntilMs = -Infinity;
  private held: MidnightHold | null = null;
  private readonly midnight: MidnightValues;
  private readonly home: CreatureGround;

  /**
   * Trial 1a: a plate is pressed while a solid block stands in the cell above it or any
   * player's feet are in that cell, on the ground (not in a jump over it).
   */
  private readonly plates: PlateLookup = {
    pressed: (marker) => {
      const plate = this.config.layout?.markers.get(marker)?.from;
      if (!plate) return false;
      const [x, y, z] = [plate[0], plate[1] + 1, plate[2]];
      const above = this.env.cell?.(x, y, z) ?? null;
      if (above !== null && isSolid(above)) return true;
      return this.standing.some(
        (f) =>
          Math.floor(f.x) === x && Math.floor(f.z) === z && Math.abs(f.y - y) <= PLATE_FOOT_HEIGHT,
      );
    },
    pulled: (marker) => this.levers?.pulled(marker) ?? false,
  };

  constructor(
    readonly config: SessionStory,
    private readonly env: StoryEnv,
    private readonly blocks: BlockLookup,
  ) {
    // After a load every trigger's previous value is false (plan 6.5); a room hands its own.
    this.current = config.state ?? loadedState(config.flags, config.triggers);
    this.time = config.time;
    this.midnight = config.midnight ?? MIDNIGHT;
    this.home = (
      config.layout?.areas.find((a) => a.id === config.rules?.sleep?.home)?.boxes ?? []
    ).map(normalBox);
    this.appearing =
      config.appearing && config.appearing.length > 0 && config.layout
        ? new AppearingBlocks(config.appearing, config.layout)
        : null;
    const layout = config.layout;
    this.levers = config.levers && layout ? new StoryLevers(config.levers, layout) : null;
    const shown = layout
      ? (config.appearing ?? []).flatMap((a) => appearingCells(a, layout) ?? [])
      : [];
    this.shown = new Set(shown.map((c) => c.join(',')));
    this.lights =
      layout && env.lights ? new StoryLights(layout, env.lights, () => this.time) : undefined;
    let readsLight = false;
    for (const t of config.triggers) eachCondition(t.when, (r) => (readsLight ||= 'lightAt' in r));
    this.readsLight = readsLight;
    this.places = layout
      ? new StoryPlaces(
          layout,
          (x, y, z) => env.cell?.(x, y, z) ?? null,
          () => env.edits?.(),
          shown,
          () => env.states?.(),
        )
      : null;
  }

  /** Story 3 A3: the session set block states: what `foodIn` found may be stale. */
  noteStates(cells: readonly { readonly x: number; readonly y: number; readonly z: number }[]) {
    this.places?.noteStates(cells);
  }

  /** Story 3 H3: the session set blocks: what `covered` and `blockIn` found may be stale. */
  noteEdits(cells: readonly { readonly x: number; readonly y: number; readonly z: number }[]) {
    this.places?.noteEdits(cells);
  }

  /** Trial 1a: the story's own body rules (none: the adventure's). */
  get rules(): StoryRules | undefined {
    return this.config.rules;
  }

  /**
   * Trial 1a: the cells the story's appearing blocks change now, for the session to set after
   * a settle. The first call after a load brings them all in line. Story 3 H5: at `nowMs` of
   * the session's clock, the levers that spring back too.
   */
  appear(player: StoryPlayer, nowMs: number): readonly AppearingChange[] {
    const read = (x: number, y: number, z: number): number | null =>
      this.env.cell?.(x, y, z) ?? null;
    const back = this.levers?.back(read, nowMs) ?? NO_CHANGES;
    if (!this.appearing) return back;
    const ctx = this.context(player);
    const holds = (rule: Condition): boolean => evalCondition(rule, ctx);
    // Only a story whose doors shut by light needs them to give way; every other one plays as before.
    const giveWay = this.readsLight ? nowMs : null;
    const shown = this.appearing.changes(holds, read, this.standing, giveWay);
    return back.length > 0 ? [...back, ...shown] : shown;
  }

  /** Story 3 H5: whether an item is a keepsake of the story; undefined: it has none. */
  get keepsake(): ((item: number) => boolean) | undefined {
    const places = this.config.keepsakes;
    return places ? (item) => places.some((p) => p.item === item) : undefined;
  }

  /**
   * Story 3 H5: whether the burning lamp of a cell comes off by hand: one that was placed or
   * stands in an open cell, never a stone the story itself lights (`appearing`).
   */
  handLamp(actor: StoryPlayer): ((x: number, y: number, z: number) => boolean) | undefined {
    if (!this.config.handLamps) return undefined;
    const block = Block.KEEPERS_LAMP_LIT;
    const ctx = this.context(actor);
    return (x, y, z) => {
      const zones = this.config.zones;
      const open = zones?.isOpen(x, y, z, block) === true;
      if (!open && !this.env.placed?.(x, y, z)) return false;
      if (this.shown.has(`${x},${y},${z}`)) return false;
      const edit = { kind: 'take', block } as const;
      return !zones?.protectedAt(x, y, z, (rule) => evalCondition(rule, ctx), edit);
    };
  }

  /** Story 3 H5: the `lever` of an action at `nowMs`: what a pull at a cell does. */
  leverAt(nowMs: number): ((x: number, y: number, z: number) => LeverWay) | undefined {
    const levers = this.levers;
    return levers ? (x, y, z) => levers.wayAt(x, y, z, nowMs) : undefined;
  }

  /** Story 3 H5: an accepted `pull`, before the settle it causes. */
  pull({ x, y, z }: { x: number; y: number; z: number }, nowMs: number): void {
    this.levers?.pull(x, y, z, nowMs);
  }

  /** Story 3 H5: whether a lever is due to spring back (a room's host without frames asks). */
  leverDue(nowMs: number): boolean {
    return this.levers?.due(nowMs) ?? false;
  }

  /** Story 3 A1: the `lock` of an action: what the use of a cell does for its actor. */
  locking(actor: StoryPlayer): ((x: number, y: number, z: number) => LockUse | null) | undefined {
    const { locks, layout } = this.config;
    if (!locks || !layout) return undefined;
    return (x, y, z) => {
      const block = this.env.cell?.(x, y, z) ?? null;
      if (block === null) return null;
      const ctx = this.context(actor);
      return lockUseAt(locks, layout, [x, y, z], block, {
        holds: (rule) => evalCondition(rule, ctx),
        carries: (item) => this.carries(actor.record, item),
        hasFlag: (flag) => this.current.flags.has(flag),
      });
    };
  }

  /** Story 3 A3: the fire road as a player finds it; null: the story has none. */
  road(
    actor: StoryPlayer,
  ): { readonly state: RoadState; readonly stops: readonly FireStop[] } | null {
    const { fireRoad, layout } = this.config;
    if (!fireRoad || !layout) return null;
    const read = this.roadReader(actor);
    return { state: roadState(fireRoad, read), stops: burningStops(fireRoad, layout, read) };
  }

  /** Story 3 A3: the `journey` of an action: where it leads from the bowl in a cell, or why nowhere. */
  journeys(
    actor: StoryPlayer,
  ): ((x: number, y: number, z: number, to: string) => Journey | 'noRoad' | 'noStop') | undefined {
    const { fireRoad, layout } = this.config;
    if (!fireRoad || !layout) return undefined;
    return (x, y, z, to) => {
      const from = stopAt(fireRoad, layout, x, y, z);
      const road = this.road(actor);
      if (!from || road?.state !== 'open') return 'noRoad';
      if (this.env.cell?.(x, y, z) !== Block.CAMPFIRE) return 'noRoad';
      const stop = road.stops.find((s) => s.id === to);
      const bowl = stop && stop !== from ? stopCell(stop, layout) : null;
      const land = this.env.land?.();
      if (!bowl || !land) return 'noStop';
      return { bowl, stand: travelStand(bowl, land) };
    };
  }

  private roadReader(actor: StoryPlayer): RoadReader {
    const ctx = this.context(actor);
    return {
      holds: (rule) => evalCondition(rule, ctx),
      hasFlag: (flag) => this.current.flags.has(flag),
      block: (x, y, z) => this.env.cell?.(x, y, z) ?? null,
    };
  }

  /** Story 3 A1: an accepted `use` opened a lock: what it sets, for good and for everybody. */
  unlock(use: LockUse): StoryStep | null {
    if (!('item' in use)) return null;
    const lock = this.config.locks?.find((l) => l.id === use.lock);
    return this.applyStep(lock?.sets ?? [], []);
  }

  get flags(): ReadonlySet<string> {
    return this.current.flags;
  }

  /** Camp 1b: whether the story allows campfires (default true). */
  get campfires(): boolean {
    return this.config.campfires !== false;
  }

  /** The whole story state (decision 12: handed across room boundaries). */
  get state(): StoryState {
    return this.current;
  }

  restore(state: StoryState): void {
    this.current = state;
  }

  /** A player's condition context with the current flags and time. */
  context(player: StoryPlayer, flags: ReadonlySet<string> = this.current.flags): ConditionContext {
    return storyConditionContext(
      this.config,
      this.env.mode(),
      this.env.progress(),
      player,
      flags,
      this.time,
      this.blocks,
      this.plates,
      this.places ?? undefined,
      this.lights,
      this.crowd,
    );
  }

  /**
   * Runs the triggers until the flags settle, with every player (decision 3: a condition
   * holds when it holds for one of them); `players` is asked each round, since the book's
   * flag event may change records. Each round that changed flags goes to `onRound`, which
   * reports it and runs the book's flag event; a task it finishes may fire more triggers.
   * At most `STORY_TRIGGER_PASSES` rounds.
   */
  settle(players: () => readonly StoryPlayer[], onRound: (step: StoryStep) => void): void {
    const rounds = (): void => this.settleRounds(players, onRound);
    if (this.readsLight && this.lights) this.lights.during(rounds);
    else rounds();
    this.levers?.settled();
  }

  private settleRounds(
    players: () => readonly StoryPlayer[],
    onRound: (step: StoryStep) => void,
  ): void {
    const triggers = this.config.triggers;
    // Story 3 H4: at daybreak the bowl burns again by itself.
    const day = this.cold && !isNight(this.time) ? this.warmBowl() : null;
    if (day) onRound(day);
    const seen = this.noteSeen(players);
    if (seen) onRound(seen);
    for (let round = 0; round < STORY_TRIGGER_PASSES; round++) {
      const all = players();
      this.standing = all.map((p) => p.feet);
      this.living = all.filter((p) => !p.dead).map((p) => p.feet);
      const ctxs = all.map((p) => this.context(p));
      const step = stepStory(triggers, this.current, ctxs);
      this.current = step.state;
      // Story 3 H5: a pull may only be answered in words.
      if (step.changes.length > 0 || step.said.length > 0) onRound(step);
      if (step.changes.length === 0) return;
    }
  }

  /**
   * An accepted `read` (Kit 1c, decision 6): the variant with the reader's context and the
   * flags before the read, then the sign's `sets` as flags.
   */
  read(cell: { x: number; y: number; z: number }, reader: StoryPlayer): StoryRead {
    const { signs } = this.config;
    const sign = signs?.signAt(cell.x, cell.y, cell.z) ?? null;
    if (!signs || !sign) return { view: null, index: null, step: null };
    const ctx = this.context(reader);
    const holds = (rule: Condition): boolean => evalCondition(rule, ctx);
    const index = signVariant(sign, holds);
    const newest = signs.newestIndex(sign, holds);
    const view = signs.withNewest(signView(sign, index), newest);
    const step = this.applyStep(sign.sets ?? [], []);
    return { view, index, newest, step };
  }

  /**
   * An accepted `hint` (Guide 1a): the next level's flag, written here and nowhere else;
   * null if all three are open already.
   */
  openHint(task: number): StoryStep | null {
    const level = hintLevelsOpen(this.current.flags, task) + 1;
    if (level > HINT_LEVELS) return null;
    return this.applyStep([hintFlag(task, level)], []);
  }

  /**
   * Trial 1b: every creature of a closed ground's camp is dead at once (`CreatureSim.campDown`
   * says its sim id): `camp.<id>.beaten`, written here and nowhere else; null if it is set
   * already or the id is no such camp.
   */
  beatCamp(simId: number): StoryStep | null {
    const camp = campOfId(this.config.camps ?? [], simId);
    if (camp?.ground === undefined) return null;
    return this.applyStep([campBeatenFlag(camp.id)], []);
  }

  /**
   * Story 3 H6: the words of a death by `cause`, `by` a creature: what it cost (with the first
   * food lost in the world, its own words), then the lesson; and the flags that count them.
   * `record` is the dead player's, its weapons still on it.
   */
  death(dead: {
    readonly record: PlayerRecord;
    readonly cause: DamageCause;
    readonly by?: Attacker;
    readonly foodLost: boolean;
    readonly atFire: boolean;
  }): { readonly tells: TellCode[]; readonly step: StoryStep | null } {
    const rules = this.config.rules;
    const sets: string[] = [];
    const first = dead.foodLost && !this.current.flags.has(FOOD_LOST_FLAG);
    if (first && rules?.death?.says.foodFirst) sets.push(FOOD_LOST_FLAG);
    const tells = tellsOfDeath(rules, dead.foodLost, dead.atFire, first);
    const lesson =
      rules?.lessons &&
      lessonDue(
        rules.lessons,
        deathRecord(dead.record, dead.cause, dead.by, isNight(this.time)),
        this.current.flags,
      );
    if (lesson) {
      sets.push(lesson.flag);
      tells.push(`lesson.${lesson.id}`);
    }
    return { tells, step: this.applyStep(sets, []) };
  }

  /**
   * Story 3 H6: what players are told by themselves, without an action of their own: the first
   * piece of fuel, and a bowl one comes near while nobody used it; once each in a world, to
   * everyone it holds for at that moment (two who share a kill's heartwood both hear it).
   * `tells` stands beside `players`.
   */
  notices(
    players: readonly StoryPlayer[],
  ): { readonly tells: TellCode[][]; readonly step: StoryStep } | null {
    const fire = this.config.rules?.fire;
    if (!fire || this.env.mode() !== 'gathering') return null;
    const flags = this.current.flags;
    const piece = fire.firstPiece !== undefined && !flags.has(FIRE_PIECE_FLAG);
    const near =
      !flags.has(FIRE_NEAR_SAID_FLAG) && !flags.has(FIRE_NEAR_USED_FLAG) ? fire.near : undefined;
    if (!piece && !near) return null;
    const sets = new Set<string>();
    const tells = players.map(({ record, feet }) => {
      const own: TellCode[] = [];
      if (piece && this.carries(record, fire.fuel)) {
        sets.add(FIRE_PIECE_FLAG).add(FIRE_HINT_FLAG);
        own.push('fire.first-piece');
      }
      if (near && this.isNear(feet, near.at)) {
        sets.add(FIRE_NEAR_SAID_FLAG);
        own.push('fire.near');
      }
      return own;
    });
    const step = sets.size > 0 ? this.applyStep([...sets], []) : null;
    return step ? { tells, step } : null;
  }

  /**
   * Story 3 H6: a `rest` was accepted at a cell and bound the player there: the first fire of
   * its kind says where one wakes. A placed block is a campfire of one's own, every other a bowl.
   * Story 3 A3: a bowl of the road is known from then on; after the road's end the first use of one
   * says that it is over.
   */
  fireUsed(
    cell: { readonly x: number; readonly y: number; readonly z: number },
    record: PlayerRecord,
    also?: { readonly x: number; readonly y: number; readonly z: number },
  ): { readonly tells: TellCode[]; readonly step: StoryStep } | null {
    const { fireRoad, layout } = this.config;
    const fire = this.config.rules?.fire;
    const at = record.respawn;
    if (!at || at[0] !== cell.x || at[1] !== cell.y || at[2] !== cell.z) return null;
    const sets: string[] = [];
    const tells: TellCode[] = [];
    // The road led on once and does no longer: said by the first bowl of it that somebody uses.
    if (
      fireRoad?.ended &&
      layout &&
      !this.current.flags.has(ROAD_ENDED_FLAG) &&
      stopAt(fireRoad, layout, cell.x, cell.y, cell.z) &&
      this.road({ record, feet: cell })?.state === 'ended'
    ) {
      sets.push(ROAD_ENDED_FLAG);
      tells.push(ROAD_ENDED);
    }
    for (const { x, y, z } of also ? [cell, also] : [cell]) {
      const stop = fireRoad && layout ? stopAt(fireRoad, layout, x, y, z) : null;
      if (stop && !this.current.flags.has(roadFlag(stop.id))) sets.push(roadFlag(stop.id));
    }
    const own =
      this.env.placed?.(cell.x, cell.y, cell.z) === true &&
      !this.shown.has(`${cell.x},${cell.y},${cell.z}`);
    const kind = fireKindFlag(own ? 'camp' : 'bowl');
    if (fire?.wake && !this.current.flags.has(kind)) {
      sets.push(kind);
      tells.push('fire.wake');
    }
    const near = fire?.near && this.config.layout?.markers.get(fire.near.at)?.from;
    if (near && near[0] === cell.x && near[1] === cell.y && near[2] === cell.z) {
      sets.push(FIRE_NEAR_USED_FLAG);
    }
    const step = sets.length > 0 ? this.applyStep(sets, []) : null;
    return step ? { tells, step } : null;
  }

  /**
   * Story 3 A3: an accepted `travel` from the bowl in a cell: both bowls were used, the other one as
   * by a rest there (the record is bound to it already).
   */
  travelled(
    from: { readonly x: number; readonly y: number; readonly z: number },
    record: PlayerRecord,
  ): { readonly tells: TellCode[]; readonly step: StoryStep } | null {
    const at = record.respawn;
    return at && this.fireUsed({ x: at[0], y: at[1], z: at[2] }, record, from);
  }

  private carries(record: PlayerRecord, item: number): boolean {
    return record.slots.some((s) => s?.item === item);
  }

  private isNear(feet: StoryPlayer['feet'], marker: string): boolean {
    const at = this.config.layout?.markers.get(marker)?.from;
    if (!at) return false;
    return (
      Math.hypot(feet.x - (at[0] + 0.5), feet.z - (at[2] + 0.5)) <= FIRE_NEAR_BLOCKS &&
      Math.abs(feet.y - at[1]) <= FIRE_NEAR_HEIGHT
    );
  }

  /**
   * Trial 1c: a fire was used by a player who carries (or just burned) the story's fuel: the
   * flag's step of its hint (`fire.hint` is told to that player), once in a world; else null.
   */
  fireHint(record: PlayerRecord, fed: boolean): StoryStep | null {
    const fire = this.config.rules?.fire;
    if (!fire || this.current.flags.has(FIRE_HINT_FLAG)) return null;
    if (!fed && !record.slots.some((s) => s?.item === fire.fuel)) return null;
    return this.applyStep([FIRE_HINT_FLAG], []);
  }

  /**
   * Story 3 H3: `sleepers`, everybody, sleep now: each one's record as it wakes, by the fire it is
   * bound to, with what it is told, the flags as a step, and the time of day they wake at. Asked
   * before the clock jumps, at `nowMs` of the session's clock. Null in a story without `sleep`
   * rules and in Creative.
   */
  sleep(sleepers: readonly StoryPlayer[], nowMs: number): Night | null {
    const sleep = this.config.rules?.sleep;
    if (!sleep || this.env.mode() !== 'gathering') return null;
    const sets = new Set<string>();
    const beds = sleepers.map((player) => {
      const at = player.record.respawn;
      return { player, ctx: this.context(player), home: at !== null && this.atHome(at) };
    });
    // Story 3 H4: the first sleep at home may end at midnight; until then no night counts.
    const { midnight } = sleep;
    const due =
      midnight !== undefined &&
      this.midnight.on &&
      !this.current.flags.has(MIDNIGHT_DONE_FLAG) &&
      beds.some((b) => b.home && evalCondition(midnight.when, b.ctx));
    const end = due ? restUntil(this.time) : null;
    const atMidnight = end?.kind === 'midnight';
    const tellPart = !end && !this.current.flags.has(SLEEP_PART_FLAG);
    const slept = beds.map(({ player, ctx, home }): Slept => {
      const full = home && sleep.full !== undefined && evalCondition(sleep.full, ctx);
      if (home && !end)
        for (const mark of sleep.marks ?? [])
          if (evalCondition(mark.when, ctx)) for (const f of mark.sets) sets.add(f);
      const max = maxHealthOf(player.record, this.config.rules);
      const record = heal(player.record, full ? max : max * sleep.part, this.config.rules);
      if (atMidnight) return { record, tells: ['sleep.midnight'] };
      if (full) return { record, tells: ['sleep.full'] };
      if (tellPart) sets.add(SLEEP_PART_FLAG);
      return { record, tells: tellPart ? ['sleep.part'] : [] };
    });
    if (atMidnight) {
      sets.add(MIDNIGHT_DONE_FLAG).add(MIDNIGHT_COLD_FLAG);
      this.calmUntilMs = nowMs + this.midnight.graceMs;
    }
    return {
      slept,
      step: this.applyStep([...sets], []),
      time: end?.until ?? REST_MORNING_TIME,
    };
  }

  private atHome([x, y, z]: readonly [number, number, number]): boolean {
    const home = this.config.rules?.sleep?.home;
    return home !== undefined && this.config.areas.contains(home, x, y, z);
  }

  /** Story 3 H4: whether the home's bowl is out since midnight. */
  private get cold(): boolean {
    return this.current.flags.has(MIDNIGHT_COLD_FLAG);
  }

  /** Story 3 H4: whether a fire lets nobody rest because the home's bowl is cold. */
  readonly coldFire = (x: number, y: number, z: number): boolean =>
    this.cold && this.atHome([x, y, z]);

  /** Story 3 H4: somebody died: the bowl burns again, before anybody wakes; null: it does already. */
  warmBowl(): StoryStep | null {
    return this.cold ? this.applyStep([], [MIDNIGHT_COLD_FLAG]) : null;
  }

  /**
   * Story 3 H4: what the Murklings at home are held to now (`CreatureSim.setMidnight`): fewer until
   * the bowl burns, and none near in the first moments. Null: nothing.
   */
  midnightHold(nowMs: number): MidnightHold | null {
    const calm = nowMs < this.calmUntilMs;
    if (!this.cold && !calm) return null;
    if (this.held?.calm !== calm || this.held.awake < Infinity !== this.cold)
      this.held = { home: this.home, calm, awake: this.cold ? this.midnight.awake : Infinity };
    return this.held;
  }

  /** Story 3 A2: the `goesOut` of an action: the other cups a block set in one of them empties. */
  readonly goesOut = (x: number, y: number, z: number, block: number): readonly Cell3[] => {
    const { oneFlame, layout } = this.config;
    if (!oneFlame || !layout) return NO_CELLS;
    const read = (...c: Cell3): number | null => this.env.cell?.(...c) ?? null;
    return cupsGoingOut(oneFlame, layout, [x, y, z], block, read);
  };

  /** Story 3 H4: the `feeds` of an action: whether a cell takes a block now; none in most stories. */
  feeding(
    actor: StoryPlayer,
  ): ((x: number, y: number, z: number, block: number) => boolean) | undefined {
    if (!this.config.feeds) return undefined;
    return (x, y, z, block) => this.feedOf({ x, y, z, block }, actor) !== null;
  }

  /** An accepted `place` that fed a cell (Story 3 H4): its flags, written as a sign's `sets`. */
  feed(cell: FedCell, actor: StoryPlayer): StoryStep | null {
    const feed = this.feedOf(cell, actor);
    return feed ? this.applyStep(feed.sets ?? [], feed.clears ?? []) : null;
  }

  private feedOf(cell: FedCell, actor: StoryPlayer): StoryFeed | null {
    const { feeds, layout } = this.config;
    if (!feeds || !layout) return null;
    const ctx = this.context(actor);
    return feedAt(feeds, layout, cell, cell.block, (rule) => evalCondition(rule, ctx));
  }

  /** The lab's flag door (Kit 1a): flags past the triggers; null if nothing changed. */
  door(set: readonly string[], clear: readonly string[]): StoryStep | null {
    return this.applyStep(set, clear);
  }

  /** Story 3 H5: the closed places a player came near for the first time in this world. */
  private noteSeen(players: () => readonly StoryPlayer[]): StoryStep | null {
    const left = this.config.outlined?.filter((a) => !this.current.flags.has(seenFlag(a.id)));
    if (!left || left.length === 0) return null;
    const all = players();
    const near = left.filter((a) => all.some((p) => nearArea(a, p.feet)));
    return near.length > 0
      ? this.applyStep(
          near.map((a) => seenFlag(a.id)),
          [],
        )
      : null;
  }

  private applyStep(set: readonly string[], clear: readonly string[]): StoryStep | null {
    const step = applyFlags(this.current, set, clear);
    if (step.changes.length === 0) return null;
    this.current = step.state;
    return step;
  }

  /** Whether the story has any protected area (cheap: the index knows). */
  get anyProtection(): boolean {
    return this.config.zones?.anyProtect ?? false;
  }

  /** Whether a cell is protected now for a player (Kit 1b; decision 5: the actor's own). */
  protectedAt(x: number, y: number, z: number, player: StoryPlayer, edit?: CellEdit): boolean {
    if (!this.anyProtection) return false;
    return this.refuses(this.context(player), x, y, z, edit);
  }

  private refuses(ctx: ConditionContext, x: number, y: number, z: number, edit?: CellEdit) {
    return protectedFor(this.config, ctx, x, y, z, edit, this.env.placed);
  }

  /** Whether a cell lies in one of the story's template placements (Camp 1a: its leaves never decay). */
  inPlacement(x: number, y: number, z: number): boolean {
    const layout = this.config.layout;
    return layout !== undefined && inPlacement(layout, x, y, z);
  }

  /** The `protectedAt` of an action: one condition context for the whole action. */
  protection(
    actor: StoryPlayer,
  ): ((x: number, y: number, z: number, edit?: CellEdit) => boolean) | undefined {
    if (!this.anyProtection) return undefined;
    const ctx = this.context(actor);
    return (x, y, z, edit) => this.refuses(ctx, x, y, z, edit);
  }

  /**
   * The story camps that hold now (decision 10: camps read world leaves only, so any
   * player's context gives the same answer); null for a story without camps.
   */
  campsHolding(player: StoryPlayer): PlacedStoryCamp[] | null {
    const { camps, layout } = this.config;
    if (!camps || camps.length === 0 || !layout) return null;
    return storyCampsHolding(camps, layout, this.context(player));
  }
}
