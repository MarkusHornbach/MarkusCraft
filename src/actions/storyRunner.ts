// The story step shared by the local session and a room's host (Story rooms a): settles, reads, protection.
import { STORY_TRIGGER_PASSES } from '../game/config';
import { ringOf } from '../creatures/species';
import { HINT_LEVELS, hintFlag, hintLevelsOpen } from '../progress/guide';
import type { WorldProgress } from '../progress/progress';
import { PROGRESS_TABLES, type ProgressTables } from '../progress/tables';
import { AreaIndex, type ProtectionLookup } from '../story/areas';
import { layoutOf } from '../story/baseLayout';
import { type PlacedStoryCamp, type StoryCamp, storyCampsHolding } from '../story/camps';
import {
  type AreaLookup,
  type BlockLookup,
  type Condition,
  type ConditionContext,
  NO_AREAS,
  STORY_GENERATOR,
  evalCondition,
} from '../story/conditions';
import { type StoryLayout, inPlacement } from '../story/layout';
import { SignIndex, type SignView, signVariant, signView } from '../story/signs';
import { type Story, storyTables } from '../story/story';
import {
  type StoryState,
  type StoryStep,
  type Trigger,
  applyFlags,
  loadedState,
  stepStory,
} from '../story/triggers';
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
}

/** The session's side of a story context: the world's mode and its book now. */
export interface StoryEnv {
  mode(): GameMode;
  progress(): WorldProgress;
}

/** An accepted read's answer: the sign's view and variant (null: no entry), its flags. */
export interface StoryRead {
  readonly view: SignView | null;
  /** The variant index (−1: "Nothing is written here."); null for a sign without an entry. */
  readonly index: number | null;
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
  };
}

/**
 * Whether a cell is protected for a context (Kit 1b): in an area whose `protect` holds.
 * False without zones.
 */
export function protectedFor(
  config: SessionStory | null,
  ctx: ConditionContext,
  x: number,
  y: number,
  z: number,
): boolean {
  const zones = config?.zones;
  if (!zones || !zones.anyProtect) return false;
  return zones.protectedAt(x, y, z, (rule: Condition) => evalCondition(rule, ctx));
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
    signs: new SignIndex(story.signs ?? [], layout),
    layout,
    camps: story.camps ?? [],
    ...(story.campfires === false ? { campfires: false } : {}),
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

  constructor(
    readonly config: SessionStory,
    private readonly env: StoryEnv,
    private readonly blocks: BlockLookup,
  ) {
    // After a load every trigger's previous value is false (plan 6.5); a room hands its own.
    this.current = config.state ?? loadedState(config.flags, config.triggers);
    this.time = config.time;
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
    const triggers = this.config.triggers;
    for (let round = 0; round < STORY_TRIGGER_PASSES; round++) {
      const ctxs = players().map((p) => this.context(p));
      const step = stepStory(triggers, this.current, ctxs);
      this.current = step.state;
      if (step.changes.length === 0) return;
      onRound(step);
    }
  }

  /**
   * An accepted `read` (Kit 1c, decision 6): the variant with the reader's context and the
   * flags before the read, then the sign's `sets` as flags.
   */
  read(cell: { x: number; y: number; z: number }, reader: StoryPlayer): StoryRead {
    const sign = this.config.signs?.signAt(cell.x, cell.y, cell.z) ?? null;
    if (!sign) return { view: null, index: null, step: null };
    const ctx = this.context(reader);
    const index = signVariant(sign, (rule) => evalCondition(rule, ctx));
    const step = this.applyStep(sign.sets ?? [], []);
    return { view: signView(sign, index), index, step };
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

  /** The lab's flag door (Kit 1a): flags past the triggers; null if nothing changed. */
  door(set: readonly string[], clear: readonly string[]): StoryStep | null {
    return this.applyStep(set, clear);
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
  protectedAt(x: number, y: number, z: number, player: StoryPlayer): boolean {
    if (!this.anyProtection) return false;
    return protectedFor(this.config, this.context(player), x, y, z);
  }

  /** Whether a cell lies in one of the story's template placements (Camp 1a: its leaves never decay). */
  inPlacement(x: number, y: number, z: number): boolean {
    const layout = this.config.layout;
    return layout !== undefined && inPlacement(layout, x, y, z);
  }

  /** The `protectedAt` of an action: one condition context for the whole action. */
  protection(actor: StoryPlayer): ((x: number, y: number, z: number) => boolean) | undefined {
    if (!this.anyProtection) return undefined;
    const ctx = this.context(actor);
    return (x, y, z) => protectedFor(this.config, ctx, x, y, z);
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
