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
}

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

  constructor(
    private readonly host: LocalHost,
    record: PlayerRecord,
    private readonly listener: SessionListener,
    progress: WorldProgress = EMPTY_PROGRESS,
    vitals: Vitals = FRESH_VITALS,
  ) {
    this.current = record;
    this.book = progress;
    this.health = vitals;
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
    const result = stepProgress(this.book, actor, event, [actor]);
    if (result.progress === this.book && result.records.length === 0) return;
    for (const { id, record } of result.records) {
      if (id !== LOCAL_PLAYER_ID) continue;
      this.current = record;
      this.listener.onPlayer(record);
    }
    this.book = result.progress;
    this.listener.onProgress?.(result.progress, result.outcomes);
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
    this.listener.onResult(decoded.action, result);
  }
}
