// Session: the one door through which the game changes the world and a player's items.
import { type Action, decodeAction, movesWithinBag } from './actions';
import { type ActionResult, type BlockChange, type PlayerPose, applyAction } from './apply';
import { type ProgressEvent, eventsOf } from '../progress/events';
import {
  EMPTY_PROGRESS,
  type ProgressOutcome,
  type WorldProgress,
  settleProgress,
  stepProgress,
} from '../progress/progress';
import { Block } from '../world/blocks';
import type { BlockState, StateChange, StateReader } from '../world/blockState';
import type { GameMode, PlayerRecord } from './playerRecord';
import { withoutBinding } from './respawnBinding';
import {
  type Attacker,
  type Damage,
  type DamageCause,
  applyDamage,
  regenerate,
} from '../health/health';
import { noteHealth } from '../health/deathCost';
import { filledAtLevelUp } from '../health/maxHealth';
import { FRESH_VITALS, type Vitals } from '../health/vitals';
import type { CreatureSim } from '../creatures/CreatureSim';
import { isTargeted, simReader } from '../hunting/simReader';
import { REST_MORNING_TIME, SLEEP_DARK_STEPS } from '../game/config';
import { PROGRESS_TABLES, type ProgressTables } from '../progress/tables';
import { blockLookup, storyCell } from '../story/blockLookup';
import type { CellEdit } from '../story/areas';
import type { SignView } from '../story/signs';
import { isEditedCell } from '../world/leafDecay';
import type { PlacedStoryCamp } from '../story/camps';
import type { ConditionContext } from '../story/conditions';
import type { FlagChange, StoryState, StoryStep } from '../story/triggers';
import { sweepKeepsakes } from './keepsakes';
import {
  type FedCell,
  type Night,
  type SessionStory,
  type StoryPlayer,
  StoryRunner,
  storyConditionContext,
} from './storyRunner';
import type { HelpText } from '../text/text';
import { type StandReader, campfireStand } from '../health/respawn';
import { type TellCode, tellsOfResult } from '../story/tells';

export type { SessionStory } from './storyRunner';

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
   * B2: damage the session applied itself, 9D's creature hits); the record is as it wakes.
   */
  onDeath?(cause: DamageCause): void;
  /**
   * Story 3 H1: words for this player alone, as codes of `src/story/tells.ts`: after the
   * `onResult` or `onDeath` they belong to.
   */
  onTell?(codes: readonly TellCode[]): void;
  /**
   * The world's flags changed (Kit 1a, story worlds): the whole set, what changed and the
   * triggers that fired (none when the lab's flag door set them) and (Story 1a) the `say`
   * texts of the triggers that fired and changed a flag, in firing order.
   */
  onFlags?(
    flags: ReadonlySet<string>,
    changes: readonly FlagChange[],
    fired: readonly string[],
    said: readonly HelpText[],
  ): void;
  /**
   * An accepted `read` (Kit 1c): the sign's text, chosen with the flags before the read set
   * its own; null for a sign without a story entry. Called before `onResult`.
   */
  onSign?(cell: { x: number; y: number; z: number }, view: SignView | null): void;
  /**
   * The time of day was set by the session (Camp 1b: a rest skipped the night); already
   * decided, the screen sets its clock.
   */
  onTime?(time: number): void;
}

/** What the story step of a simulation step sees (`noteStory`). */
export interface StoryPose {
  readonly feet: { readonly x: number; readonly y: number; readonly z: number };
  readonly time: number;
  /** Story 3 A2: the player lies dead (the death overlay): nobody for `anyIn`. */
  readonly dead?: boolean;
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
    /** Camp 1a: the recorded edits (placed blocks keep their leaves); tests may leave them out. */
    readonly edits?: ReadonlyMap<string, ReadonlyMap<number, number>>;
    /** Story 3 A3: the stored block states (`foodIn`); absent: no chest was ever changed. */
    readonly states?: ReadonlyMap<string, ReadonlyMap<number, BlockState>>;
    /** Story 3 A2: packed light of a cell, null where the chunk is not lit; absent: never known. */
    getLight?(x: number, y: number, z: number): number | null;
    setState?(x: number, y: number, z: number, state: BlockState | null): boolean;
    /** The state of a cell whose block the caller knows, in any chunk (Story 3 H1). */
    stateFor?(block: number, x: number, y: number, z: number): BlockState | null;
    /** A block also of a chunk that is not loaded (Story 3 H1: the bound campfire at a death). */
    peekBlock?(x: number, y: number, z: number, cache: Map<string, Uint8Array>): number;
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
  /** Camp 1b: the time of day now (a fraction of a cycle); absent: `noteStory`'s last value. */
  time?(): number;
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
  /** The story (Kit 1a; Story rooms a: the shared runner); null outside story worlds. */
  private readonly runner: StoryRunner | null = null;
  private readonly tables: ProgressTables;
  /** Story 3 A2: whether the player lies dead, as the screen last told it. */
  private dead = false;
  /** The time of day as the screen last told it (`noteStory`, Camp 1b); null before. */
  private dayTime: number | null = null;

  constructor(
    private readonly host: LocalHost,
    record: PlayerRecord,
    private readonly listener: SessionListener,
    progress: WorldProgress = EMPTY_PROGRESS,
    vitals: Vitals = FRESH_VITALS,
    storyConfig: SessionStory | null = null,
  ) {
    this.current = record;
    this.book = progress;
    this.health = vitals;
    this.tables = storyConfig?.tables ?? PROGRESS_TABLES;
    if (storyConfig) {
      // Story 1a: `blockAt` reads the host's world (an unloaded chunk never holds).
      const blocks = blockLookup(
        {
          getBlock: (x, y, z) => host.world.getBlock(x, y, z),
          hasChunk: (cx, cz) => host.world.hasChunk?.(cx, cz) ?? true,
        },
        storyConfig.layout ?? null,
      );
      const layout = storyConfig.layout ?? null;
      const env = {
        mode: () => host.mode,
        progress: () => this.book,
        cell: (x: number, y: number, z: number) => storyCell(host.world, layout, x, y, z),
        placed: (x: number, y: number, z: number) =>
          host.world.edits !== undefined && isEditedCell(host.world.edits, x, y, z),
        edits: () => host.world.edits,
        states: () => host.world.states,
        land: () => this.land(),
        lights: [
          { getLight: (x: number, y: number, z: number) => host.world.getLight?.(x, y, z) ?? null },
        ],
      };
      this.runner = new StoryRunner(storyConfig, env, blocks);
    }
  }

  /**
   * Story 3 H1: takes the story's keepsakes out of the stored guests' records when a world is
   * loaded (it was saved while they were in the room); the same list if none carries one.
   */
  sweepGuests<G extends { readonly record: PlayerRecord }>(guests: G[]): G[] {
    const config = this.runner?.config;
    const places = config?.keepsakes;
    if (!config || !places) return guests;
    const { world } = this.host;
    const stateAt = (x: number, y: number, z: number): BlockState | null =>
      world.stateFor?.(storyCell(world, config.layout ?? null, x, y, z) ?? Block.AIR, x, y, z) ??
      null;
    let changed = false;
    const next = guests.map((guest) => {
      const swept = sweepKeepsakes(places, guest.record, this.current, stateAt);
      if (!swept) return guest;
      changed = true;
      this.setStates(swept.states);
      this.current = swept.host;
      return { ...guest, record: swept.record };
    });
    return changed ? next : guests;
  }

  /** Stores block states and reports them. */
  private setStates(changes: readonly StateChange[]): void {
    for (const c of changes) this.host.world.setState?.(c.x, c.y, c.z, c.state);
    this.runner?.noteStates(changes);
    this.listener.onStates?.(changes);
  }

  /** The single player as the story sees it, standing at `feet`. */
  private player(feet: { x: number; y: number; z: number }): StoryPlayer {
    return { feet, record: this.current, dead: this.dead };
  }

  /**
   * Story rooms a (decision 12): the whole story state (flags and each trigger's last value)
   * for a room that opens; null outside story worlds.
   */
  get storyState(): StoryState | null {
    return this.runner?.state ?? null;
  }

  /** The world's flags (Kit 1a): empty outside story worlds. */
  get flags(): ReadonlySet<string> {
    return this.runner?.flags ?? NO_STORY_FLAGS;
  }

  /**
   * The story step (Kit 1a, plan 6.5): once per simulation step from `Game`, next to
   * `notePose`, with the player's feet and the time of day; runs the triggers.
   */
  noteStory(pose: StoryPose): void {
    this.dayTime = pose.time;
    this.dead = pose.dead === true;
    if (!this.runner) return;
    this.runner.time = pose.time;
    this.settleStory(pose.feet);
  }

  /**
   * The lab's flag door (Kit 1a): sets and clears flags past the triggers, then lets the
   * triggers and the book follow. Only `src/game/lab.ts` calls it (`pipeline.test.ts`).
   */
  changeFlags(set: readonly string[], clear: readonly string[]): void {
    const step = this.runner?.door(set, clear);
    if (!step) return;
    this.listener.onFlags?.(step.state.flags, step.changes, [], []);
    this.stepFlags();
    this.settleStory(this.host.pose());
  }

  /** Story 3 A3: the fire road as the player finds it; null without one. */
  fireRoad(): ReturnType<StoryRunner['road']> {
    return this.runner?.road(this.player(this.host.pose())) ?? null;
  }

  /** The story camps that hold now (Trial 1b, tests and the bot); null without any. */
  storyCamps(): PlacedStoryCamp[] | null {
    return this.runner?.campsHolding(this.player(this.host.pose())) ?? null;
  }

  /** Whether the story has any protected area (Kit 1b; cheap: the index knows). */
  get anyProtection(): boolean {
    return this.runner?.anyProtection ?? false;
  }

  /**
   * Whether a cell is protected now (Kit 1b, plan 6.10): in an area whose `protect` holds
   * for the local player and the current flags. False outside story worlds. With `edit`
   * (Trial 1a) an open cell counts as free for it.
   */
  protectedAt(x: number, y: number, z: number, edit?: CellEdit): boolean {
    return this.runner?.protectedAt(x, y, z, this.player(this.host.pose()), edit) ?? false;
  }

  /**
   * Story 1a: the condition context of the story now (the host's pose, the current flags),
   * read-only, for the bot's story camps.
   */
  conditionContext(): ConditionContext {
    const player = this.player(this.host.pose());
    if (this.runner) return this.runner.context(player);
    return storyConditionContext(null, this.host.mode, this.book, player, NO_STORY_FLAGS, 0);
  }

  /**
   * Runs the triggers until the flags settle: each change is a flag event for the book, and
   * a task the book finishes may fire more triggers (`taskDone`). Bounded like a chain. Then
   * the story's appearing blocks follow (Trial 1a).
   */
  private settleStory(feet: { x: number; y: number; z: number }): void {
    this.runner?.settle(
      () => [this.player(feet)],
      (step) => {
        this.listener.onFlags?.(step.state.flags, step.changes, step.fired, step.said);
        if (step.changes.length > 0) this.stepFlags();
      },
    );
    const noticed = this.runner?.notices([this.player(feet)]);
    if (noticed) {
      this.flagStep(noticed.step);
      this.tell(noticed.tells[0]);
    }
    const appeared = this.runner?.appear(this.player(feet), this.host.nowMs()) ?? [];
    if (appeared.length > 0) this.setBlocks(appeared);
    if (this.runner?.rules?.sleep?.midnight)
      this.host.creatures?.()?.setMidnight(this.runner.midnightHold(this.host.nowMs()));
  }

  /** Blocks of the world changed (Story 3 H3; the test tool sets them past the session). */
  noteEdits(cells: readonly { x: number; y: number; z: number }[]): void {
    this.runner?.noteEdits(cells);
  }

  /** Sets blocks in the world, then tells the screen. */
  private setBlocks(changes: readonly BlockChange[]): void {
    for (const c of changes) this.host.world.setBlock(c.x, c.y, c.z, c.id);
    this.noteEdits(changes);
    this.listener.onBlocks(changes);
  }

  /**
   * An accepted `read` (Kit 1c, plan 6.14): the text with the flags as they were, then the
   * sign's `sets` as a trigger would set them (a flag event for the book).
   */
  private readSign(cell: { x: number; y: number; z: number }): void {
    const where = { x: cell.x, y: cell.y, z: cell.z };
    const read = this.runner?.read(where, this.player(this.host.pose()));
    this.listener.onSign?.(where, read?.view ?? null);
    const step = read?.step;
    if (!step) return;
    this.listener.onFlags?.(step.state.flags, step.changes, [], []);
    this.stepFlags();
  }

  /** An accepted `hint` (Guide 1a): the level's flag is set and reported like a sign's. */
  private openHint(task: number): void {
    const step = this.runner?.openHint(task);
    if (!step) return;
    this.listener.onFlags?.(step.state.flags, step.changes, [], []);
    this.stepFlags();
  }

  /** Trial 1b: a closed ground's camp was beaten: its flag, reported like a sign's. */
  private beatCamp(simId: number): void {
    const step = this.runner?.beatCamp(simId);
    if (!step) return;
    this.listener.onFlags?.(step.state.flags, step.changes, [], []);
    this.stepFlags();
  }

  /** Story 3 H4: a block fed to a cell of the story: its flags, reported like a sign's. */
  private feed(cell: FedCell): void {
    this.flagStep(this.runner?.feed(cell, this.player(this.host.pose())) ?? null);
  }

  /** Reports flags the runner changed outside a settle; the book sees them. */
  private flagStep(step: StoryStep | null): void {
    if (!step) return;
    this.listener.onFlags?.(step.state.flags, step.changes, [], []);
    this.stepFlags();
  }

  /** Trial 1c: the first fire used with fuel carried in this world: its hint is due. */
  private fireHint(fed: boolean): boolean {
    const step = this.runner?.fireHint(this.current, fed);
    if (!step) return false;
    this.listener.onFlags?.(step.state.flags, step.changes, [], []);
    this.stepFlags();
    return true;
  }

  /** Story 3 H3: what the night gave: health, flags, and the words to say. */
  private wake({ slept, step }: Night) {
    const [{ record, tells }] = slept;
    if (record !== this.current) {
      this.current = record;
      this.listener.onPlayer(record);
    }
    if (step) {
      this.listener.onFlags?.(step.state.flags, step.changes, [], []);
      this.stepFlags();
    }
    return tells;
  }

  /**
   * What a death cost and teaches, for its waking (Trial 1c, Story 3 H6); the player's respawn
   * point is kept in it. Its flags are reported.
   */
  private deathTells(cause: DamageCause, foodLost: boolean, by?: Attacker): TellCode[] {
    if (!this.runner?.rules?.death) return [];
    const atFire = campfireStand(this.current.respawn, this.land()) !== null;
    const dead = { record: this.current, cause, by, foodLost, atFire };
    const { tells, step } = this.runner.death(dead);
    this.flagStep(step);
    return tells;
  }

  /** The blocks of any cell, also of a chunk that is not loaded; the chunks it reads are kept with it. */
  private land(): StandReader {
    const { world } = this.host;
    const cache = new Map<string, Uint8Array>();
    return {
      getBlock: (x, y, z) => world.peekBlock?.(x, y, z, cache) ?? world.getBlock(x, y, z),
    };
  }

  private tell(codes: readonly TellCode[]): void {
    if (codes.length > 0) this.listener.onTell?.(codes);
  }

  /** A record with new XP (Trial 1c: full health at a level-up, where the story says so). */
  private takeProgress(record: PlayerRecord): void {
    this.current = filledAtLevelUp(this.current, record, this.runner?.rules);
    this.listener.onPlayer(this.current);
  }

  /** The book's flag event with the current flags (story worlds in Adventure). */
  private stepFlags(): void {
    if (!this.runner || this.host.mode !== 'gathering') return;
    this.step({ kind: 'flag', flags: this.runner.flags });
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

  /**
   * Once when a world opens (Polish 4b): tasks already at their goal, and count-1 craft tasks
   * whose recipe this player made before, finish now, with their XP and notices.
   */
  settle(): void {
    if (this.host.mode !== 'gathering') return;
    const actor = { id: LOCAL_PLAYER_ID, record: this.current };
    const result = settleProgress(this.book, [actor], this.tables);
    if (result.progress === this.book && result.records.length === 0) return;
    for (const { id, record } of result.records) {
      if (id !== LOCAL_PLAYER_ID) continue;
      this.takeProgress(record);
    }
    this.book = result.progress;
    this.listener.onProgress?.(result.progress, result.outcomes);
    if (this.runner && result.outcomes.some((o) => o.kind === 'chapterDone')) this.stepFlags();
  }

  /**
   * Story 3 A5: once after the first story step of a world saved by an older version of its story:
   * a new task whose flag was set long ago is done now, not at the next flag that changes.
   */
  noteUpdated(): void {
    this.stepFlags();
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
  /** Leaf decay (Camp 1a): placed leaves and story placements never decay. */
  private readonly keepLeaf = (x: number, y: number, z: number): boolean => {
    const edits = this.host.world.edits;
    return (
      (edits !== undefined && isEditedCell(edits, x, y, z)) ||
      (this.runner?.inPlacement(x, y, z) ?? false)
    );
  };

  noteTime(nowMs: number): void {
    if (this.host.mode !== 'gathering') return;
    const rules = this.runner?.rules;
    const noted = noteHealth(this.health, this.current.health, nowMs, rules);
    const next = regenerate(this.current, noted, nowMs, rules);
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
    const rules = this.runner?.rules;
    const out = applyDamage(this.current, this.health, damage, this.host.nowMs(), rules);
    this.health = out.vitals;
    if (out.record !== this.current) {
      this.current = out.record;
      this.listener.onPlayer(out.record);
    }
    if (out.died) {
      this.listener.onDeath?.(out.died);
      // Story 3 H4: the bowl burns before the player wakes at it.
      const step = this.runner?.warmBowl() ?? null;
      this.flagStep(step);
      if (step) this.settleStory(this.host.pose());
      this.tell(this.deathTells(out.died, out.foodLost === true, damage.by));
    }
    return out.died !== null;
  }

  /** Runs one event through the progress step and reports what changed. */
  private step(event: ProgressEvent): void {
    const actor = { id: LOCAL_PLAYER_ID, record: this.current };
    const result = stepProgress(this.book, actor, event, [actor], this.tables);
    if (result.progress === this.book && result.records.length === 0) return;
    for (const { id, record } of result.records) {
      if (id !== LOCAL_PLAYER_ID) continue;
      this.takeProgress(record);
    }
    this.book = result.progress;
    this.listener.onProgress?.(result.progress, result.outcomes);
    // Kit 1a: a chapter that opens counts the flags set before it (plan 6.7).
    if (this.runner && result.outcomes.some((o) => o.kind === 'chapterDone')) this.stepFlags();
  }

  /**
   * Test tool: replaces the record past the action layer (`give`, `clearInventory`).
   * Game and UI code must not call this; `pipeline.test.ts` guards it.
   */
  replaceRecord(record: PlayerRecord): void {
    this.current = record;
    this.listener.onPlayer(record);
  }

  /** The time of day for `rest`: the host's, else the last one the screen told (or none). */
  private timeOfDay(): { time?: number } {
    const time = this.host.time?.() ?? this.dayTime;
    return time === null ? {} : { time };
  }

  /** Camp 1b: a campfire went; a respawn point bound to one of its cells ends. */
  private clearRespawn(cells: readonly (readonly [number, number, number])[]): void {
    const next = withoutBinding(this.current, cells);
    if (next === this.current) return;
    this.current = next;
    this.listener.onPlayer(next);
  }

  private stateReader(): StateReader | undefined {
    const world = this.host.world;
    const getState = world.getState?.bind(world);
    return getState ? { getState } : undefined;
  }

  /** What the use of a fire means to the story: a rest there, or a journey, which uses both bowls. */
  private usedFire(action: Action): ReturnType<StoryRunner['fireUsed']> {
    if (action.kind === 'travel') return this.runner?.travelled(action, this.current) ?? null;
    return action.kind === 'rest' ? (this.runner?.fireUsed(action, this.current) ?? null) : null;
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
      protectedAt: this.runner?.protection(this.player(pose)),
      feeds: this.runner?.feeding(this.player(pose)),
      handLamp: this.runner?.handLamp(this.player(pose)),
      keepsake: this.runner?.keepsake,
      coldFire: this.runner?.coldFire,
      goesOut: this.runner?.goesOut,
      lever: this.runner?.leverAt(this.host.nowMs()),
      lock: this.runner?.locking(this.player(pose)),
      journey: this.runner?.journeys(this.player(pose)),
      keepLeaf: this.keepLeaf,
      storyFlags: this.runner?.flags,
      rules: this.runner?.rules,
      ...this.timeOfDay(),
      targeted: sim ? isTargeted(sim, SOLO_PLAYER) : false,
      darkNear:
        sim && this.runner?.rules?.sleep
          ? (x: number, y: number, z: number) => sim.darkPlaceNear(x, y, z, SLEEP_DARK_STEPS)
          : undefined,
      campfires: this.runner ? this.runner.campfires : true,
    };
    const result = applyAction(ctx, decoded.action, this.host.nowMs());
    // Events read the world before the action's blocks are set.
    const events = this.host.mode === 'gathering' ? eventsOf(decoded.action, result, ctx) : [];
    let beaten: number | null = null;
    if (result.ok) {
      if (result.blocks.length > 0) this.setBlocks(result.blocks);
      // States after the blocks: a placed chest's cell must be a chest by now.
      if (result.states && !movesWithinBag(action)) this.setStates(result.states);
      if (result.vitals) this.health = result.vitals;
      // The sim applies the hit on its own clock (Phase 9 part C).
      if (result.creature && sim) {
        const { id, damage, killed, fromX, fromZ } = result.creature;
        sim.applyHit(id, { damage, killed, fromX, fromZ, by: SOLO_PLAYER });
        if (killed) beaten = sim.campDown(id);
      }
      if (result.player) {
        this.current = result.player;
        this.listener.onPlayer(result.player);
      }
    }
    // Story 3 A3: nothing that was after the player at the old place follows it.
    if (result.ok && result.travel) sim?.forget(SOLO_PLAYER);
    if (result.ok && result.campfires) this.clearRespawn(result.campfires);
    // Camp 1b: alone, the one player resting is every player: the night is skipped at once.
    let slept: readonly TellCode[] = [];
    if (result.ok && result.rest === 'resting') {
      // The story step that follows judges the new time at once.
      if (this.runner) this.runner.time = ctx.time ?? this.runner.time;
      const night = this.runner?.sleep([this.player(pose)], this.host.nowMs()) ?? null;
      const time = night?.time ?? REST_MORNING_TIME;
      this.dayTime = time;
      if (this.runner) this.runner.time = time;
      this.listener.onTime?.(time);
      if (night) slept = this.wake(night);
    }
    for (const event of events) this.step(event);
    if (result.ok && decoded.action.kind === 'read') this.readSign(decoded.action);
    if (result.ok && decoded.action.kind === 'hint') this.openHint(decoded.action.task);
    if (result.ok && result.fed) this.feed(result.fed);
    if (result.ok && result.lock) this.flagStep(this.runner?.unlock(result.lock) ?? null);
    if (result.ok && result.death) this.flagStep(this.runner?.warmBowl() ?? null);
    if (beaten !== null) this.beatCamp(beaten);
    const hint =
      result.ok && decoded.action.kind === 'rest' && this.fireHint(result.fire === 'fed');
    const used = result.ok ? this.usedFire(decoded.action) : null;
    if (used) this.flagStep(used.step);
    if (result.ok && decoded.action.kind === 'pull')
      this.runner?.pull(decoded.action, this.host.nowMs());
    // Kit 1a: the triggers look at the world after every accepted action.
    if (result.ok && this.runner) this.settleStory(this.host.pose());
    this.listener.onResult(decoded.action, result);
    if (!result.ok) return;
    this.tell([
      ...tellsOfResult(result),
      ...slept,
      ...(hint ? (['fire.hint'] as const) : []),
      ...(used?.tells ?? []),
      ...(result.death ? this.deathTells(result.death.cause, result.death.foodLost === true) : []),
    ]);
  }
}
