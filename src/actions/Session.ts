// Session: the one door through which the game changes the world and a player's items.
import { type Action, decodeAction } from './actions';
import { type ActionResult, type BlockChange, type PlayerPose, applyAction } from './apply';
import { type ProgressEvent, eventsOf } from '../progress/events';
import {
  EMPTY_PROGRESS,
  type ProgressOutcome,
  type WorldProgress,
  stepProgress,
} from '../progress/progress';
import type { BlockState, StateChange, StateReader } from '../world/blockState';
import type { GameMode, PlayerRecord } from './playerRecord';
import { type Damage, type DamageCause, applyDamage, regenerate } from '../health/health';
import { FRESH_VITALS, type Vitals } from '../health/vitals';
import type { CreatureSim } from '../creatures/CreatureSim';
import { simReader } from '../hunting/simReader';
import { PROGRESS_TABLES, type ProgressTables } from '../progress/tables';
import { STORY_TRIGGER_PASSES } from '../game/config';
import { ringOf } from '../creatures/species';
import type { ProtectionLookup } from '../story/areas';
import type { StoryLayout } from '../story/layout';
import { blockLookup } from '../story/blockLookup';
import { type SignIndex, type SignView, signText } from '../story/signs';
import {
  type AreaLookup,
  type BlockLookup,
  type ConditionContext,
  evalCondition,
} from '../story/conditions';
import {
  type FlagChange,
  type StoryState,
  type Trigger,
  applyFlags,
  loadedState,
  stepStory,
} from '../story/triggers';

/** The players who have one chest open (a room). */
export interface ChestViewers {
  x: number;
  y: number;
  z: number;
  ids: readonly number[];
}

export interface SessionListener {
  /** Blocks were set in the world (already applied when this is called). */
  onBlocks(changes: readonly BlockChange[]): void;
  /**
   * Block states were set (a chest's slots, Phase 8 part B3a), after the blocks of the
   * same action; already applied when this is called.
   */
  onStates?(changes: readonly StateChange[]): void;
  /**
   * Who has the chest open that this player has open (a room, Phase 8 part B3a): player
   * ids, this player too; `ids` empty when the chest was broken.
   */
  onViewers?(viewers: ChestViewers): void;
  /** The local player's confirmed record changed. */
  onPlayer(record: PlayerRecord): void;
  /** The answer to a submitted action. */
  onResult(action: Action, result: ActionResult): void;
  /**
   * The world's task book changed, or a step had outcomes (Adventure, Phase 8). Records
   * changed by XP were reported through `onPlayer` first.
   */
  onProgress?(progress: WorldProgress, outcomes: readonly ProgressOutcome[]): void;
  /**
   * The local player died without an answer to its own action telling it (Phase 9 part
   * B2: damage the session applied itself, 9D's creature hits); the record is full again.
   */
  onDeath?(cause: DamageCause): void;
  /**
   * The world's flags changed (Kit 1a, story worlds): the whole set, what changed and the
   * triggers that fired (none when the lab's flag door set them) and (Story 1a) the `say`
   * texts of the triggers that fired and changed a flag, in firing order.
   */
  onFlags?(
    flags: ReadonlySet<string>,
    changes: readonly FlagChange[],
    fired: readonly string[],
    said: readonly string[],
  ): void;
  /**
   * An accepted `read` (Kit 1c): the sign's text, chosen with the flags before the read set
   * its own; null for a sign without a story entry. Called before `onResult`.
   */
  onSign?(cell: { x: number; y: number; z: number }, view: SignView | null): void;
}

/**
 * What a local session needs to run a story (Kit 1a): its triggers and areas, its book's
 * tables, the world's saved flags and generator, the spawn (for `playerRing`) and the
 * start time of day. Without it a session has no flags and its story step does nothing.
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
}

/** What the story step of a simulation step sees (`noteStory`). */
export interface StoryPose {
  readonly feet: { readonly x: number; readonly y: number; readonly z: number };
  readonly time: number;
}

const NO_STORY_FLAGS: ReadonlySet<string> = new Set<string>();

/**
 * The game and the user interface hand every action to a session and change the screen
 * when the listener reports back. A session may answer later (a network session in
 * Phase 4): callers must not expect the listener to have run when `submit` returns.
 */
export interface Session {
  /** The local player's record as last confirmed. */
  readonly record: PlayerRecord;
  submit(action: Action): void;
}

/** What a local session works on. The world is the only thing it changes. */
export interface LocalHost {
  world: {
    getBlock(x: number, y: number, z: number): number;
    setBlock(x: number, y: number, z: number, id: number): boolean;
    /** Block states (Phase 8 part B3a); worlds of tests without chests may leave them out. */
    getState?(x: number, y: number, z: number): BlockState | null;
    /** Story 1a: whether a chunk is loaded (`blockAt` reads null there); absent: always. */
    hasChunk?(cx: number, cz: number): boolean;
    setState?(x: number, y: number, z: number, state: BlockState | null): boolean;
  };
  mode: GameMode;
  /** Pose of the local player. */
  pose(): PlayerPose;
  /** Simulation time in milliseconds. */
  nowMs(): number;
  /**
   * The creature simulation of the world, if it has one (Phase 9 part C): hits are checked
   * against it and an accepted hit is handed to it. Without it every `hit` is `gone`.
   */
  creatures?(): CreatureSim | null;
}

/** The id of the single player in the progress step. */
export const LOCAL_PLAYER_ID = 'local';

/** The single player's id among the creature sim's players (`PlayerPoint.id`, Phase 9D). */
export const SOLO_PLAYER = 0;

/** Single-player session: validates and applies at once, on this device. */
export class LocalSession implements Session {
  private current: PlayerRecord;
  private book: WorldProgress;
  /** The player's vitals (Phase 9 part B): never saved, fresh with every session. */
  private health: Vitals = FRESH_VITALS;
  /** The story's flags and triggers (Kit 1a); null outside story worlds. */
  private story: StoryState | null = null;
  /** Story 1a: the world's blocks as `blockAt` reads them (the host's world, markers resolved). */
  private readonly blocks: BlockLookup;
  /** The time of day of the last story step (actions are judged at it). */
  private storyTime = 0;
  private readonly tables: ProgressTables;

  constructor(
    private readonly host: LocalHost,
    record: PlayerRecord,
    private readonly listener: SessionListener,
    progress: WorldProgress = EMPTY_PROGRESS,
    vitals: Vitals = FRESH_VITALS,
    private readonly storyConfig: SessionStory | null = null,
  ) {
    this.current = record;
    this.book = progress;
    this.health = vitals;
    this.tables = storyConfig?.tables ?? PROGRESS_TABLES;
    this.blocks = blockLookup(
      {
        getBlock: (x, y, z) => host.world.getBlock(x, y, z),
        hasChunk: (cx, cz) => host.world.hasChunk?.(cx, cz) ?? true,
      },
      storyConfig?.layout ?? null,
    );
    if (storyConfig) {
      // After a load every trigger's previous value is false (plan 6.5).
      this.story = loadedState(storyConfig.flags, storyConfig.triggers);
      this.storyTime = storyConfig.time;
    }
  }

  /** The world's flags (Kit 1a): empty outside story worlds. */
  get flags(): ReadonlySet<string> {
    return this.story?.flags ?? NO_STORY_FLAGS;
  }

  /**
   * The story step (Kit 1a, plan 6.5): once per simulation step from `Game`, next to
   * `notePose`, with the player's feet and the time of day; runs the triggers.
   */
  noteStory(pose: StoryPose): void {
    if (!this.story) return;
    this.storyTime = pose.time;
    this.settleStory(pose.feet);
  }

  /**
   * The lab's flag door (Kit 1a): sets and clears flags past the triggers, then lets the
   * triggers and the book follow. Only `src/game/lab.ts` calls it (`pipeline.test.ts`).
   */
  changeFlags(set: readonly string[], clear: readonly string[]): void {
    if (!this.story) return;
    const step = applyFlags(this.story, set, clear);
    if (step.changes.length === 0) return;
    this.story = step.state;
    this.listener.onFlags?.(step.state.flags, step.changes, [], []);
    this.stepFlags();
    this.settleStory(this.host.pose());
  }

  /** Whether the story has any protected area (Kit 1b; cheap: the index knows). */
  get anyProtection(): boolean {
    return this.storyConfig?.zones?.anyProtect ?? false;
  }

  /**
   * Whether a cell is protected now (Kit 1b, plan 6.10): in an area whose `protect` holds
   * for the local player and the current flags. False outside story worlds.
   */
  protectedAt(x: number, y: number, z: number): boolean {
    const zones = this.storyConfig?.zones;
    if (!zones || !zones.anyProtect || !this.story) return false;
    const ctx = this.storyContext(this.host.pose(), this.story.flags);
    return zones.protectedAt(x, y, z, (rule) => evalCondition(rule, ctx));
  }

  /** The `protectedAt` of an action's context: one condition context for the whole action. */
  private protectionOf(
    pose: PlayerPose,
  ): ((x: number, y: number, z: number) => boolean) | undefined {
    const zones = this.storyConfig?.zones;
    if (!zones || !zones.anyProtect || !this.story) return undefined;
    const ctx = this.storyContext(pose, this.story.flags);
    const holds = (rule: Parameters<typeof evalCondition>[0]): boolean => evalCondition(rule, ctx);
    return (x, y, z) => zones.protectedAt(x, y, z, holds);
  }

  /**
   * Story 1a: the condition context of the story now (the host's pose, the current flags),
   * read-only, for the bot's story camps.
   */
  conditionContext(): ConditionContext {
    return this.storyContext(this.host.pose(), this.flags);
  }

  /** The condition context of the story's triggers: the player's state and the story's. */
  private storyContext(feet: { x: number; y: number; z: number }, flags: ReadonlySet<string>) {
    const cfg = this.storyConfig;
    const spawn = cfg?.spawn ?? { x: 0, z: 0 };
    const ctx: ConditionContext = {
      progress: this.host.mode === 'gathering' ? this.book : null,
      tables: this.tables,
      record: this.current,
      tracked: null,
      mode: this.host.mode,
      gen: cfg?.gen ?? 0,
      feet,
      playerRing: ringOf(Math.hypot(feet.x - spawn.x, feet.z - spawn.z)),
      spawn,
      inRoom: false,
      inventory: this.current.slots,
      flags,
      time: this.storyTime,
      areas: cfg?.areas ?? { has: () => false, contains: () => false },
      blocks: this.blocks,
    };
    return ctx;
  }

  /**
   * Runs the triggers until the flags settle: each change is a flag event for the book, and
   * a task the book finishes may fire more triggers (`taskDone`). Bounded like a chain.
   */
  private settleStory(feet: { x: number; y: number; z: number }): void {
    const cfg = this.storyConfig;
    if (!cfg) return;
    for (let round = 0; round < STORY_TRIGGER_PASSES; round++) {
      const state = this.story;
      if (!state) return;
      const step = stepStory(cfg.triggers, state, this.storyContext(feet, state.flags));
      this.story = step.state;
      if (step.changes.length === 0) return;
      this.listener.onFlags?.(step.state.flags, step.changes, step.fired, step.said);
      this.stepFlags();
    }
  }

  /**
   * An accepted `read` (Kit 1c, plan 6.14): the text with the flags as they were, then the
   * sign's `sets` as a trigger would set them (a flag event for the book).
   */
  private readSign(cell: { x: number; y: number; z: number }): void {
    const sign = this.storyConfig?.signs?.signAt(cell.x, cell.y, cell.z) ?? null;
    const where = { x: cell.x, y: cell.y, z: cell.z };
    if (!sign || !this.story) {
      this.listener.onSign?.(where, null);
      return;
    }
    const ctx = this.storyContext(this.host.pose(), this.story.flags);
    this.listener.onSign?.(
      where,
      signText(sign, (rule) => evalCondition(rule, ctx)),
    );
    const step = applyFlags(this.story, sign.sets ?? [], []);
    if (step.changes.length === 0) return;
    this.story = step.state;
    this.listener.onFlags?.(step.state.flags, step.changes, [], []);
    this.stepFlags();
  }

  /** The book's flag event with the current flags (story worlds in Adventure). */
  private stepFlags(): void {
    if (!this.story || this.host.mode !== 'gathering') return;
    this.step({ kind: 'flag', flags: this.story.flags });
  }

  get record(): PlayerRecord {
    return this.current;
  }

  /** The world's task book as last changed. */
  get progress(): WorldProgress {
    return this.book;
  }

  /**
   * Test tool: replaces the world's task book past the action layer (`setProgress`).
   * Game and UI code must not call this; `pipeline.test.ts` guards it.
   */
  replaceProgress(progress: WorldProgress): void {
    this.book = progress;
    this.listener.onProgress?.(progress, []);
  }

  /** The player's feet Y, once per simulation step: the reach tasks (Adventure only). */
  notePose(y: number): void {
    if (this.host.mode !== 'gathering') return;
    this.step({ kind: 'pose', y });
  }

  /** The player's vitals as last changed (Phase 9 part B). */
  get vitals(): Vitals {
    return this.health;
  }

  /** Whether "Invulnerable" of the lab's dev tools is on (Lab 1b). */
  get invulnerable(): boolean {
    return this.health.protectedUntilMs === Infinity;
  }

  /**
   * The lab's "Invulnerable" switch (Lab 1b): the vitals' protection lasts for ever (on) or
   * ends now (off), so `applyDamage` takes nothing of any cause, 9D's creature hits too.
   * Only the dev tools panel of a lab world calls it; the vitals are never saved.
   */
  setInvulnerable(on: boolean): void {
    this.health = { ...this.health, protectedUntilMs: on ? Infinity : -Infinity };
  }

  /**
   * The simulation time, once per simulation step while health is on (Phase 9 part B):
   * regeneration. At full health it costs one comparison and reports nothing.
   */
  noteTime(nowMs: number): void {
    if (this.host.mode !== 'gathering') return;
    const next = regenerate(this.current, this.health, nowMs);
    this.health = next.vitals;
    if (next.record === this.current) return;
    this.current = next.record;
    this.listener.onPlayer(next.record);
  }

  /**
   * Damage the session applies itself (9C–9E: a creature's hit), through the same
   * `applyDamage` as a `hurt`; a death is reported by `onDeath`. Returns whether it killed.
   */
  damage(damage: Damage): boolean {
    if (this.host.mode !== 'gathering') return false;
    const out = applyDamage(this.current, this.health, damage, this.host.nowMs());
    this.health = out.vitals;
    if (out.record !== this.current) {
      this.current = out.record;
      this.listener.onPlayer(out.record);
    }
    if (out.died) this.listener.onDeath?.(out.died);
    return out.died !== null;
  }

  /** Runs one event through the progress step and reports what changed. */
  private step(event: ProgressEvent): void {
    const actor = { id: LOCAL_PLAYER_ID, record: this.current };
    const result = stepProgress(this.book, actor, event, [actor], this.tables);
    if (result.progress === this.book && result.records.length === 0) return;
    for (const { id, record } of result.records) {
      if (id !== LOCAL_PLAYER_ID) continue;
      this.current = record;
      this.listener.onPlayer(record);
    }
    this.book = result.progress;
    this.listener.onProgress?.(result.progress, result.outcomes);
    // Kit 1a: a chapter that opens counts the flags set before it (plan 6.7).
    if (this.story && result.outcomes.some((o) => o.kind === 'chapterDone')) this.stepFlags();
  }

  /**
   * Test tool: replaces the record past the action layer (`give`, `clearInventory`).
   * Game and UI code must not call this; `pipeline.test.ts` guards it.
   */
  replaceRecord(record: PlayerRecord): void {
    this.current = record;
    this.listener.onPlayer(record);
  }

  private stateReader(): StateReader | undefined {
    const world = this.host.world;
    const getState = world.getState?.bind(world);
    return getState ? { getState } : undefined;
  }

  submit(action: Action): void {
    // Decoding again costs little and gives every source of actions the same checks.
    const decoded = decodeAction(action);
    if (!decoded.ok) {
      this.listener.onResult(action, { ok: false, reason: 'invalid' });
      return;
    }
    const pose = this.host.pose();
    const sim = this.host.creatures?.() ?? null;
    const ctx = {
      world: this.host.world,
      mode: this.host.mode,
      pose,
      record: this.current,
      players: [pose],
      progress: this.book,
      states: this.stateReader(),
      vitals: this.health,
      creatures: sim ? simReader(sim) : undefined,
      tables: this.tables,
      protectedAt: this.protectionOf(pose),
    };
    const result = applyAction(ctx, decoded.action, this.host.nowMs());
    // Events read the world before the action's blocks are set.
    const events = this.host.mode === 'gathering' ? eventsOf(decoded.action, result, ctx) : [];
    if (result.ok) {
      for (const change of result.blocks) {
        this.host.world.setBlock(change.x, change.y, change.z, change.id);
      }
      if (result.blocks.length > 0) this.listener.onBlocks(result.blocks);
      // States after the blocks: a placed chest's cell must be a chest by now.
      if (result.states) {
        for (const change of result.states) {
          this.host.world.setState?.(change.x, change.y, change.z, change.state);
        }
        this.listener.onStates?.(result.states);
      }
      if (result.vitals) this.health = result.vitals;
      // The sim applies the hit on its own clock (Phase 9 part C).
      if (result.creature && sim) {
        const { id, damage, killed, fromX, fromZ } = result.creature;
        sim.applyHit(id, { damage, killed, fromX, fromZ, by: SOLO_PLAYER });
      }
      if (result.player) {
        this.current = result.player;
        this.listener.onPlayer(result.player);
      }
    }
    for (const event of events) this.step(event);
    if (result.ok && decoded.action.kind === 'read') this.readSign(decoded.action);
    // Kit 1a: the triggers look at the world after every accepted action.
    if (result.ok && this.story) this.settleStory(this.host.pose());
    this.listener.onResult(decoded.action, result);
  }
}
