// A guest of a room: joins, receives the world, sends its actions and pose, applies what
// the host reports, keeps the time of day in step, reconnects after a lost connection.
import type { Action } from '../actions/actions';
import type { ActionResult, BlockChange, CreatureHitResult } from '../actions/apply';
import type { PlayerRecord } from '../actions/playerRecord';
import { LOCAL_PLAYER_ID, type Session, type SessionListener } from '../actions/Session';
import {
  type SessionStory,
  protectedFor,
  sessionStoryOf,
  storyConditionContext,
} from '../actions/storyRunner';
import type { GameMode } from '../actions/playerRecord';
import type { CellEdit } from '../story/areas';
import { signView } from '../story/signs';
import { storyById } from '../story/story';
import { isTellCode } from '../story/tells';
import { PROGRESS_TABLES, type ProgressTables } from '../progress/tables';
import { type FlagChange, flagChanges } from '../story/triggers';
import {
  EMPTY_PROGRESS,
  type WorldProgress,
  outcomesOfBook,
  outcomesOfRecord,
} from '../progress/progress';
import {
  HEARTBEAT_TIMEOUT_MS,
  JOIN_ATTEMPTS,
  JOIN_TIMEOUT_MS,
  PING_INTERVAL_MS,
  POSE_SEND_HZ,
  RECONNECT_INTERVAL_MS,
  RECONNECT_WINDOW_MS,
  RENDER_DISTANCE_DEFAULT,
} from '../game/config';
import { CreatureBuffer } from './creatureBuffer';
import type { WorldEdits } from '../save/saveFormat';
import {
  type BlockState,
  type StateChange,
  type StateStack,
  type WorldStates,
  emptyChest,
} from '../world/blockState';
import { Block } from '../world/blocks';
import { timeAfter } from '../world/dayNight';
import { isEditedCell } from '../world/leafDecay';
import { type WorldGen, worldGenOf } from '../world/generation/worldOptions';
import { BreakClock } from './breakTiming';
import { isDamageCause } from '../health/health';
import type { PeerEvent } from './HostSession';
import { RemoteRoster } from './interpolation';
import {
  type GuestMessage,
  type HostMessage,
  type JoinReject,
  type NetPose,
  type SnapshotChunk,
  type SnapshotState,
  type Welcome,
  decodeHostMessage,
  encodeMessage,
} from './protocol';
import { guestPeerId, roomOfAnyBuild, roomPeerId } from './roomCode';
import { joinParts, joinStates } from './snapshot';
import {
  type Connection,
  type Network,
  SignalError,
  type SignalState,
  type Signaling,
} from './transport';
import type { HelpText } from '../text/text';

/** Whether the host changed a record's XP, first finds or first crafts. */
function progressChanged(a: PlayerRecord, b: PlayerRecord): boolean {
  return (
    a.xp !== b.xp || a.found.length !== b.found.length || a.crafted.length !== b.crafted.length
  );
}

export type ClientStatus = 'offline' | 'connecting' | 'syncing' | 'online' | 'reconnecting';

/**
 * Why joining failed. `build` also covers a listed room of another build; `lost`: every
 * attempt's connection closed before the world arrived (Fix Join 1).
 */
export type JoinFailure = JoinReject | 'unreachable' | 'not-found' | 'terrain' | 'timeout' | 'lost';

export class JoinError extends Error {
  readonly reason: JoinFailure;
  constructor(reason: JoinFailure) {
    super(reason);
    this.reason = reason;
  }
}

/** How a joined room ended: the host closed it, the host was lost, or this guest left. */
export type EndReason = 'closed' | 'lost' | 'left';

/** The world a guest plays in: blocks and block states the host reports are set here. */
export interface GuestWorld {
  /** The recorded edits (Story 3 H1: what was placed may be taken from an open cell). */
  readonly edits?: WorldEdits;
  setBlock(x: number, y: number, z: number, id: number): boolean;
  storedState?(x: number, y: number, z: number): BlockState | null;
  /** The stored state, else the derived one of a block (loot, Phase 8 part B3b). */
  stateFor?(block: number, x: number, y: number, z: number): BlockState | null;
  setState?(x: number, y: number, z: number, state: BlockState | null): boolean;
}

export interface ClientListener extends SessionListener {
  /**
   * The world arrived: on joining, and again after a reconnect (`rejoin`). Returns the
   * world that the host's blocks are set in from now on.
   */
  onWorld(welcome: Welcome, edits: WorldEdits, states: WorldStates, rejoin: boolean): GuestWorld;
  onPeer(event: PeerEvent): void;
  onStatus(status: ClientStatus): void;
  /** The room is over for this guest (not called while joining fails). */
  onEnd(reason: EndReason): void;
}

export interface ClientOptions {
  network: Network;
  build: string;
  key: string;
  name: string;
  /** The figure's look (1–8). */
  look: number;
  code: string;
  randomBytes: (count: number) => ArrayLike<number>;
  clock: () => number;
  /** False under a stepped clock (test mode): no heartbeat or join timeout. Default true. */
  timeouts?: boolean;
  /**
   * The clock the guest's screen measures break progress on (its simulation time);
   * `clock` if not given. Records carry its times instead of the host's (`BreakClock`).
   */
  actionClock?: () => number;
  /** The render distance in chunks, told to the host for its creatures (Phase 9A2). */
  view?: number;
  /** The terrain checksum this device computes for a seed and generator. */
  checksum: (seed: number, gen: WorldGen) => number;
  listener: ClientListener;
}

/** A join or rejoin in flight: its connection and what has arrived so far. */
interface Attempt {
  conn: Connection;
  welcome: Welcome | null;
  parts: SnapshotChunk[][];
  states: SnapshotState[][];
  resolve: () => void;
  reject: (error: JoinError) => void;
}

export class ClientSession implements Session {
  readonly roster = new RemoteRoster();
  /** The host's creatures near this guest (Phase 9 part A2). */
  readonly creatures = new CreatureBuffer();
  status: ClientStatus = 'offline';
  /** The player id the host gave this guest, and its name in the room. */
  selfId: number | null = null;
  selfName: string | null = null;
  selfSlot = 0;
  /** The name and look this guest asks for (`hello`, `profile`). */
  private name: string;
  private look: number;
  /** The last round trip of a ping, or null before the first pong. */
  rttMs: number | null = null;
  private readonly o: ClientOptions;
  private signaling: Signaling | null = null;
  private conn: Connection | null = null;
  private attempt: Attempt | null = null;
  private world: GuestWorld | null = null;
  /** The record as the screen sees it: break start times on the screen's clock. */
  private current: PlayerRecord | null = null;
  /** The world's task book as the host last reported it (Phase 8 part A2). */
  private book: WorldProgress = EMPTY_PROGRESS;
  private readonly breakClock = new BreakClock();
  private seq = 0;
  private readonly pending = new Map<number, Action>();
  private joinStartMs = 0;
  private lastHeardMs = 0;
  private lastPingMs = -Infinity;
  private reconnectStartMs = 0;
  private nextAttemptMs = 0;
  private attempting = false;
  private time = 0;
  private timeAtMs = 0;
  private frozenTime = false;
  private lastPose: NetPose | null = null;
  private lastFly = false;
  private lastBusy = false;
  private lastHeld = 0;
  private lastPoseMs = -Infinity;
  private pendingTeleport = false;
  /** The host's last answer, also to messages no `submit` sent (tests of the host). */
  lastResult: { seq: number; ok: boolean; reason: string | null } | null = null;
  /** Poses sent so far (tests count them). */
  posesSent = 0;
  /** `progress` messages received so far (tests count them). */
  progressReceived = 0;
  /** Story rooms a: `flags` messages received so far (tests count them). */
  flagsReceived = 0;
  /**
   * Fix Join 1: joins tried again because a connection closed before the world arrived
   * (the screen logs them, tests count them).
   */
  joinRetries = 0;
  /** A repeated join opened a new signaling: the host may still hold the old peer's channel. */
  private newPeer = false;
  /** Ends a join that waits for a connection when its time is up (`update`). */
  private joinDeadline: ((error: JoinError) => void) | null = null;
  /** Story rooms a: the room's story (a story world), for sign texts, notices and zones. */
  private story: SessionStory | null = null;
  /** Story rooms a: the world's flags as the host last reported them. */
  private storyFlags: ReadonlySet<string> = new Set<string>();
  /** The world's mode (from `welcome`). */
  private mode: GameMode = 'creative';
  /** The pose the screen last gave (`setPose`), for the screen's protection notice. */
  private screenPose: NetPose | null = null;

  constructor(options: ClientOptions) {
    this.o = options;
    this.name = options.name;
    this.look = options.look;
  }

  /** The figure's look as this guest sent it. */
  get selfLook(): number {
    return this.look;
  }

  get code(): string {
    return this.o.code;
  }

  /** The state of this guest's signaling connection (debug overlay). */
  get signalState(): SignalState {
    return this.signaling?.state ?? 'off';
  }

  get record(): PlayerRecord {
    if (!this.current) throw new Error('not joined');
    return this.current;
  }

  get frozen(): boolean {
    return this.frozenTime;
  }

  /** The world's task book as the host last reported it. */
  get progress(): WorldProgress {
    return this.book;
  }

  /** Story rooms a: the world's flags as the host last reported them. */
  get flags(): ReadonlySet<string> {
    return this.storyFlags;
  }

  /** The room's book tables: its story's (decision 13), else the adventure's. */
  private get tables(): ProgressTables {
    return this.story?.tables ?? PROGRESS_TABLES;
  }

  /** Story rooms a: whether the room's story protects any area. */
  get anyProtection(): boolean {
    return this.story?.zones?.anyProtect ?? false;
  }

  /**
   * Story rooms a (6.5): whether a cell is protected for this guest's own player now, with
   * the host's flags; for the screen only (the notice line), the host decides every action.
   * With `edit` (Story 3 H1) an open cell counts as free for it, as on the host.
   */
  protectedAt(x: number, y: number, z: number, edit?: CellEdit): boolean {
    const story = this.story;
    const pose = this.screenPose;
    if (!story || !this.anyProtection || !pose || !this.current) return false;
    const player = { feet: pose, record: this.current };
    const ctx = storyConditionContext(
      story,
      this.mode,
      this.book,
      player,
      this.storyFlags,
      this.timeOfDay(),
    );
    return protectedFor(story, ctx, x, y, z, edit, this.placed);
  }

  /** Whether a cell's block was placed: an edit of the guest's own copy of the world. */
  private readonly placed = (x: number, y: number, z: number): boolean => {
    const edits = this.world?.edits;
    return edits !== undefined && isEditedCell(edits, x, y, z);
  };

  // --- joining ---------------------------------------------------------------------------

  /**
   * Joins the room; resolves once the world arrived, rejects with a `JoinError`. A
   * connection that closes before the world arrived, while the host neither ended the room
   * nor refused this guest, is tried again on the same signaling (the host then knows the
   * peer and replaces its old channel), within `JOIN_TIMEOUT_MS` and `JOIN_ATTEMPTS`.
   */
  async join(): Promise<void> {
    this.setStatus('connecting');
    this.joinStartMs = this.o.clock();
    try {
      const signaling = this.o.network.signaling();
      this.signaling = signaling;
      try {
        await signaling.open(guestPeerId(this.o.build, this.o.randomBytes(8)));
      } catch {
        throw new JoinError('unreachable');
      }
      for (let attempt = 1; ; attempt++) {
        const conn = await this.inTime(this.connect(attempt > 1));
        this.setStatus('syncing');
        try {
          await this.hello(conn);
          return;
        } catch (error) {
          const retry = error instanceof JoinError && error.reason === 'lost';
          if (!retry || attempt >= JOIN_ATTEMPTS || this.joinTimeUp()) throw error;
          if (this.status !== 'syncing') throw error;
          this.joinRetries++;
          this.setStatus('connecting');
        }
      }
    } catch (error) {
      this.joinDeadline = null;
      this.dispose();
      this.setStatus('offline');
      throw error instanceof JoinError ? error : new JoinError('unreachable');
    }
  }

  private joinTimeUp(nowMs: number = this.o.clock()): boolean {
    return this.o.timeouts !== false && nowMs - this.joinStartMs > JOIN_TIMEOUT_MS;
  }

  /** A connection being made, ended by the join timeout; one that comes late is closed. */
  private inTime(pending: Promise<Connection>): Promise<Connection> {
    return new Promise<Connection>((resolve, reject) => {
      let done = false;
      this.joinDeadline = (error) => {
        done = true;
        reject(error);
      };
      pending.then(
        (conn) => {
          if (done) {
            conn.close();
            return;
          }
          this.joinDeadline = null;
          resolve(conn);
        },
        (error: unknown) => {
          if (done) return;
          this.joinDeadline = null;
          reject(error);
        },
      );
    });
  }

  /**
   * Connects to the room. On a repeated attempt the room was there a moment ago: a code
   * not found now means the host closed it, any other failure that the connection is lost;
   * a signaling that closed meanwhile is opened again (a new peer id).
   */
  private async connect(repeat: boolean): Promise<Connection> {
    let signaling = this.signaling;
    try {
      if (!signaling || signaling.state !== 'open') {
        if (!repeat) throw new SignalError('unreachable');
        signaling?.close();
        signaling = this.o.network.signaling();
        this.signaling = signaling;
        this.newPeer = true;
        await signaling.open(guestPeerId(this.o.build, this.o.randomBytes(8)));
      }
      return await signaling.connect(roomPeerId(this.o.build, this.o.code));
    } catch (error) {
      const reason = error instanceof SignalError ? error.reason : 'unreachable';
      if (repeat) throw new JoinError(reason === 'not-found' ? 'closed' : 'lost');
      if (reason === 'not-found') throw new JoinError(await this.notFoundReason());
      throw new JoinError(reason === 'timeout' ? 'timeout' : 'unreachable');
    }
  }

  /** A code that is not found may be a room of another build: then the version message. */
  private async notFoundReason(): Promise<JoinFailure> {
    try {
      const list = await this.o.network.directory.list();
      if (!list.ok) return 'not-found';
      const other = list.ids.some((id) => {
        const room = roomOfAnyBuild(id);
        return room !== null && room.code === this.o.code && room.build !== this.o.build;
      });
      return other ? 'build' : 'not-found';
    } catch {
      return 'not-found';
    }
  }

  /** Sends `hello` on a new connection and waits for the world. */
  private hello(conn: Connection): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const attempt: Attempt = { conn, welcome: null, parts: [], states: [], resolve, reject };
      this.attempt = attempt;
      this.conn = conn;
      conn.onMessage = (text) => this.receive(conn, text);
      conn.onClose = () => this.connectionClosed(conn);
      // A channel that closed between opening and now reported it to nobody.
      if (!conn.open) {
        this.connectionClosed(conn);
        return;
      }
      this.lastHeardMs = this.o.clock();
      this.send({
        t: 'hello',
        build: this.o.build,
        key: this.o.key,
        name: this.name,
        look: this.look,
        view: this.o.view ?? RENDER_DISTANCE_DEFAULT,
      });
    });
  }

  private failAttempt(error: JoinError): void {
    const attempt = this.attempt;
    if (!attempt) return;
    this.attempt = null;
    attempt.conn.onClose = null;
    attempt.conn.close();
    if (this.conn === attempt.conn) this.conn = null;
    attempt.reject(error);
  }

  // --- the session ---------------------------------------------------------------------

  submit(action: Action): void {
    if (this.status !== 'online' || !this.conn) {
      // Nothing is sent while the host is away; the screen shows nothing for it.
      this.o.listener.onResult(action, { ok: false, reason: 'invalid' });
      return;
    }
    // Story 3 A3: the host takes the next pose with the teleport mark for the arrival, so one that
    // still waits for its turn goes out before the journey.
    if (action.kind === 'travel' && this.pendingTeleport && this.screenPose) {
      const { screenPose: at, lastPoseMs, lastFly, lastBusy, lastHeld } = this;
      this.setPose(at, lastPoseMs, true, lastFly, lastBusy, true, lastHeld);
    }
    const seq = ++this.seq;
    this.pending.set(seq, action);
    this.breakClock.noteSubmit(action, (this.o.actionClock ?? this.o.clock)());
    this.send({ t: 'action', seq, action });
  }

  /** Test tool: any text to the host, past the encoder. */
  sendRaw(text: string): void {
    this.conn?.send(text);
  }

  /**
   * A new name or look: the host tells everyone (and answers with the name the room uses).
   * Kept for a `hello` after a reconnect.
   */
  setProfile(name: string, look: number): void {
    this.name = name;
    this.look = look;
    if (this.status === 'online') this.send({ t: 'profile', name, look });
  }

  /**
   * The own pose, whether the player flies and whether it holds break on a block; sent at
   * most `POSE_SEND_HZ` times a second and only when it changed.
   */
  setPose(
    pose: NetPose,
    nowMs: number,
    teleport = false,
    fly = false,
    busy = false,
    /** Past the send rate (a reported fall needs its landing pose first, Phase 9B2). */
    force = false,
    /** Polish 4a: the level of the light in the selected slot (0 = none). */
    held = 0,
  ): void {
    if (teleport) this.pendingTeleport = true;
    this.screenPose = pose;
    if (this.status !== 'online') return;
    const last = this.lastPose;
    const changed =
      !last ||
      last.x !== pose.x ||
      last.y !== pose.y ||
      last.z !== pose.z ||
      last.yaw !== pose.yaw ||
      last.pitch !== pose.pitch ||
      this.lastFly !== fly ||
      this.lastBusy !== busy ||
      this.lastHeld !== held;
    if (!changed && !this.pendingTeleport) return;
    if (!force && nowMs - this.lastPoseMs < 1000 / POSE_SEND_HZ - 0.5) return;
    this.lastPose = { x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw, pitch: pose.pitch };
    this.lastFly = fly;
    this.lastBusy = busy;
    const heldChanged = this.lastHeld !== held;
    this.lastHeld = held;
    this.lastPoseMs = nowMs;
    this.send({
      t: 'pose',
      ...this.lastPose,
      tp: this.pendingTeleport,
      fly,
      busy,
      ...(heldChanged ? { held } : {}),
    });
    this.pendingTeleport = false;
    this.posesSent++;
  }

  /** The room's time of day, advancing locally between pongs. */
  timeOfDay(nowMs: number = this.o.clock()): number {
    if (this.frozenTime) return this.time;
    return timeAfter(this.time, (nowMs - this.timeAtMs) / 1000);
  }

  /** Pings, the heartbeat, the join timeout and reconnecting; called by frames and a timer. */
  update(nowMs: number = this.o.clock()): void {
    if (this.status === 'connecting' || this.status === 'syncing') {
      if (this.joinTimeUp(nowMs)) {
        this.failAttempt(new JoinError('timeout'));
        const deadline = this.joinDeadline;
        this.joinDeadline = null;
        deadline?.(new JoinError('timeout'));
      }
      return;
    }
    if (this.status === 'online') {
      if (this.o.timeouts !== false && nowMs - this.lastHeardMs > HEARTBEAT_TIMEOUT_MS) {
        this.lose();
        return;
      }
      if (nowMs - this.lastPingMs >= PING_INTERVAL_MS) {
        this.lastPingMs = nowMs;
        this.send(
          this.rttMs === null
            ? { t: 'ping', ts: nowMs }
            : { t: 'ping', ts: nowMs, rtt: this.rttMs },
        );
      }
      return;
    }
    if (this.status === 'reconnecting') {
      if (nowMs - this.reconnectStartMs > RECONNECT_WINDOW_MS) {
        this.end('lost');
        return;
      }
      // An attempt that hangs is given up when the next one is due.
      if (this.attempt && nowMs >= this.nextAttemptMs) this.failAttempt(new JoinError('timeout'));
      if (!this.attempting && !this.attempt && nowMs >= this.nextAttemptMs) {
        this.nextAttemptMs = nowMs + RECONNECT_INTERVAL_MS;
        void this.retry();
      }
    }
  }

  /** "Leave world": says goodbye; `dispose` closes the connection a moment later. */
  leave(): void {
    if (this.status === 'offline') return;
    if (this.conn?.open) this.send({ t: 'bye' });
    this.attempt = null;
    this.setStatus('offline');
    this.roster.clear();
    this.creatures.clear();
  }

  /** Closes the connection and the signaling; nothing more is reported. */
  dispose(): void {
    const conn = this.conn;
    this.conn = null;
    if (conn) {
      conn.onClose = null;
      conn.onMessage = null;
      conn.close();
    }
    this.signaling?.close();
    this.signaling = null;
  }

  /** Test tool: the transport dies without a goodbye (a crash, the network gone). */
  dropConnection(): void {
    this.signaling?.close();
  }

  // --- incoming --------------------------------------------------------------------------

  /**
   * Polish 3: this guest's own accepted hit as the host told it: the buffer holds the new
   * health at once (rows follow in send order), the screen gets the hit as alone (its own
   * last pose as where it came from).
   */
  private ownHit([id, damage, health]: [number, number, number]): CreatureHitResult {
    this.creatures.noteHealth(id, health);
    const from = this.lastPose;
    return { id, damage, killed: health === 0, health, fromX: from?.x ?? 0, fromZ: from?.z ?? 0 };
  }

  private receive(conn: Connection, text: string): void {
    if (conn !== this.conn) return;
    const now = this.o.clock();
    this.lastHeardMs = now;
    const decoded = decodeHostMessage(text);
    // A host of the same build sends nothing invalid; anything else is ignored.
    if (!decoded.ok) return;
    const m = decoded.message;
    const attempt = this.attempt;
    if (attempt) {
      this.receiveJoining(attempt, m, now);
      return;
    }
    switch (m.t) {
      case 'result': {
        this.lastResult = { seq: m.seq, ok: m.ok, reason: m.ok ? null : m.reason };
        const action = this.pending.get(m.seq);
        if (!action) return;
        this.pending.delete(m.seq);
        const result: ActionResult = m.ok
          ? {
              ok: true,
              blocks: [],
              player: null,
              notices: m.notices,
              ...(m.death ? { death: m.death } : {}),
              ...(m.lost ? { lost: true as const } : {}),
              ...(m.hit ? { creature: this.ownHit(m.hit) } : {}),
              ...(m.rest ? { rest: m.rest } : {}),
              ...(m.travel
                ? { travel: { x: m.travel[0] + 0.5, y: m.travel[1], z: m.travel[2] + 0.5 } }
                : {}),
            }
          : { ok: false, reason: m.reason };
        // Story rooms a (decision 6): the reader's variant, drawn from this build's story.
        if (m.ok && action.kind === 'read') this.reportSign(action, m.sign, m.newest);
        this.o.listener.onResult(action, result);
        break;
      }
      case 'rest':
        // Camp 1b: only the host decides who rests and when the night is skipped.
        if (m.time !== undefined) this.adoptTime(m.time, this.frozenTime, now);
        this.o.listener.onPeer({
          kind: 'rest',
          resting: m.resting,
          total: this.roster.list().length + 1,
          skipped: m.time !== undefined,
          ...(m.time !== undefined ? { time: m.time } : {}),
        });
        break;
      case 'flags':
        this.flagsReceived++;
        this.adoptFlags(m.set, m.clear, m.said);
        break;
      case 'tell': {
        const codes = m.codes.filter(isTellCode);
        if (codes.length > 0) this.o.listener.onTell?.(codes);
        break;
      }
      case 'record': {
        const before = this.current;
        this.current = this.breakClock.view(m.record);
        this.o.listener.onPlayer(this.current);
        // Level-ups and first finds the guest learns from its own record (plan 5.12).
        if (before && progressChanged(before, m.record)) {
          const outcomes = outcomesOfRecord(before, m.record, LOCAL_PLAYER_ID, this.tables);
          this.o.listener.onProgress?.(this.book, outcomes);
        }
        break;
      }
      case 'progress': {
        const before = this.book;
        this.book = m.progress;
        this.progressReceived++;
        // Story rooms b: a story world's tasks are in its own tables.
        const outcomes = outcomesOfBook(before, m.progress, m.done, this.tables);
        this.o.listener.onProgress?.(m.progress, outcomes);
        break;
      }
      case 'blocks': {
        const changes: BlockChange[] = [];
        for (let i = 0; i < m.changes.length; i += 4) {
          changes.push({
            x: m.changes[i],
            y: m.changes[i + 1],
            z: m.changes[i + 2],
            id: m.changes[i + 3],
          });
        }
        for (const c of changes) this.world?.setBlock(c.x, c.y, c.z, c.id);
        if (m.by !== this.selfId) this.roster.noteEdit(m.by);
        this.o.listener.onBlocks(changes);
        break;
      }
      case 'chest': {
        const state = 'gone' in m ? null : this.patchedChest(m.x, m.y, m.z, m.slots);
        this.world?.setState?.(m.x, m.y, m.z, state);
        const change: StateChange = { x: m.x, y: m.y, z: m.z, state };
        this.o.listener.onStates?.([change]);
        break;
      }
      case 'viewers':
        this.o.listener.onViewers?.({ x: m.x, y: m.y, z: m.z, ids: m.ids });
        break;
      case 'poses':
        for (const p of m.poses) {
          if (p.id === this.selfId) continue;
          this.roster.push(p.id, p, now, p.tp);
          this.roster.setFlags(p.id, p.fly, p.busy, p.held);
        }
        break;
      case 'creatures':
        this.creatures.apply(m.c, m.gone ?? [], now, m.tick);
        break;
      case 'joined':
        this.roster.add(m.id, m.name, m.slot, m.look, false, null, now);
        this.o.listener.onPeer({ kind: 'joined', id: m.id, name: m.name, slot: m.slot });
        break;
      case 'left': {
        const gone = this.roster.remove(m.id);
        if (gone)
          this.o.listener.onPeer({ kind: 'left', id: m.id, name: gone.name, reason: m.reason });
        break;
      }
      case 'profile':
        if (m.id === this.selfId) {
          this.selfName = m.name;
          this.look = m.look;
        } else {
          this.roster.setProfile(m.id, m.name, m.look);
        }
        this.o.listener.onPeer({ kind: 'profile', id: m.id, name: m.name, look: m.look });
        break;
      case 'died': {
        if (m.id === this.selfId) {
          // Damage the host applied itself (9D): no result tells this screen otherwise.
          if (isDamageCause(m.cause)) this.o.listener.onDeath?.(m.cause);
          break;
        }
        const name = this.roster.get(m.id)?.name;
        if (name !== undefined) {
          this.o.listener.onPeer({ kind: 'died', id: m.id, name, cause: m.cause });
        }
        break;
      }
      case 'pong':
        this.rttMs = now - m.ts;
        this.adoptTime(m.time, m.frozen, now);
        break;
      case 'bye':
        this.end('closed');
        break;
      default:
        break;
    }
  }

  /** An accepted read's sign as the panel shows it; no variant (no story entry): null. */
  private reportSign(
    cell: { x: number; y: number; z: number },
    index: number | undefined,
    newest: number | undefined,
  ): void {
    const where = { x: cell.x, y: cell.y, z: cell.z };
    const signs = this.story?.signs;
    const sign = signs?.signAt(where.x, where.y, where.z);
    const view =
      signs && sign && index !== undefined
        ? signs.withNewest(signView(sign, index), newest ?? null)
        : null;
    this.o.listener.onSign?.(where, view);
  }

  /** The host's flag changes of one settle, and the `say` of the triggers it names. */
  private adoptFlags(
    set: readonly string[],
    clear: readonly string[],
    said: readonly string[],
  ): void {
    const next = new Set(this.storyFlags);
    for (const f of clear) next.delete(f);
    for (const f of set) next.add(f);
    const changes = flagChanges(this.storyFlags, next);
    this.storyFlags = next;
    const triggers = this.story?.triggers ?? [];
    const texts: HelpText[] = [];
    for (const id of said) {
      const say = triggers.find((t) => t.id === id)?.say;
      if (say !== undefined) texts.push(say);
    }
    if (changes.length === 0 && texts.length === 0) return;
    this.o.listener.onFlags?.(next, changes, [], texts);
  }

  /** The chest in a cell with the host's changed slots (count 0 empties a slot). */
  private patchedChest(x: number, y: number, z: number, changed: readonly number[]): BlockState {
    // The host diffed against the same base: stored, else derived (the guest's terrain is
    // the host's, so both derive the same loot).
    const base =
      this.world?.stateFor?.(Block.CHEST, x, y, z) ??
      this.world?.storedState?.(x, y, z) ??
      emptyChest();
    const slots: (StateStack | null)[] = base.slots.slice();
    for (let i = 0; i < changed.length; i += 3) {
      const count = changed[i + 2];
      slots[changed[i]] = count > 0 ? { item: changed[i + 1], count } : null;
    }
    return { kind: 'chest', slots };
  }

  private receiveJoining(attempt: Attempt, m: HostMessage, now: number): void {
    switch (m.t) {
      case 'reject':
        // Fix Join 1: a repeated join on a new peer id (the signaling was lost) may meet
        // this guest's own first channel on the host: that is no second tab.
        this.failAttempt(
          new JoinError(m.reason === 'duplicate' && this.newPeer ? 'lost' : m.reason),
        );
        return;
      case 'welcome': {
        const gen = this.welcomeGen(m);
        // A generator this build does not know cannot give the host's terrain.
        if (!gen || this.o.checksum(m.seed, gen) !== m.checksum) {
          this.send({ t: 'bye' });
          this.failAttempt(new JoinError('terrain'));
          return;
        }
        attempt.welcome = m;
        return;
      }
      case 'snapshot':
        if (attempt.welcome) {
          attempt.parts.push(m.chunks);
          attempt.states.push(m.states);
        }
        return;
      case 'ready': {
        const welcome = attempt.welcome;
        if (!welcome) return;
        this.attempt = null;
        const rejoin = this.selfId !== null;
        this.selfId = welcome.id;
        this.selfName = welcome.name;
        this.selfSlot = welcome.slot;
        this.current = welcome.record;
        this.book = welcome.progress;
        this.mode = welcome.mode;
        this.screenPose = welcome.pose;
        this.pending.clear();
        this.roster.clear();
        for (const p of welcome.players) {
          this.roster.add(p.id, p.name, p.slot, p.look, p.host, p.pose, now);
        }
        this.creatures.clear();
        this.creatures.apply(welcome.creatures, [], now);
        this.adoptTime(welcome.time, welcome.frozen, now);
        this.lastPose = null;
        this.lastPingMs = -Infinity;
        this.world = this.o.listener.onWorld(
          welcome,
          joinParts(attempt.parts),
          joinStates(attempt.states),
          rejoin,
        );
        this.adoptStory(welcome, rejoin);
        this.setStatus('online');
        attempt.resolve();
        return;
      }
      case 'bye':
        this.failAttempt(new JoinError('closed'));
        return;
      default:
        return;
    }
  }

  /**
   * The generator of a welcome (decision 14): a story world's needs the same story at the
   * same version in this build; anything else this build does not know is null.
   */
  private welcomeGen(m: Welcome): WorldGen | null {
    if (m.story === null) return worldGenOf(m.generatorVersion, m.options);
    const story = storyById(m.story.id);
    if (!story || story.version !== m.story.version) return null;
    if (m.generatorVersion !== 5 || m.options !== null) return null;
    return { version: 5, story: m.story.id, base: m.story.base };
  }

  /**
   * The welcome's story and flags (6.5): reported once, with no notice; a rejoin reports
   * only what changed while this guest was away.
   */
  private adoptStory(welcome: Welcome, rejoin: boolean): void {
    const story = welcome.story ? storyById(welcome.story.id) : null;
    this.story = story ? sessionStoryOf(story, welcome.flags) : null;
    const before = rejoin ? this.storyFlags : new Set<string>();
    const flags = new Set(welcome.flags);
    this.storyFlags = flags;
    if (!this.story) return;
    const changes: readonly FlagChange[] = flagChanges(before, flags);
    if (rejoin && changes.length === 0) return;
    this.o.listener.onFlags?.(flags, changes, [], []);
  }

  private adoptTime(time: number, frozen: boolean, now: number): void {
    this.time = time;
    this.timeAtMs = now;
    this.frozenTime = frozen;
  }

  // --- losing the host -------------------------------------------------------------------

  private connectionClosed(conn: Connection): void {
    if (conn !== this.conn) return;
    this.conn = null;
    if (this.attempt?.conn === conn) {
      // Fix Join 1: the host did not end the room (that is `bye`): `join` tries again.
      this.failAttempt(new JoinError(this.status === 'reconnecting' ? 'timeout' : 'lost'));
      return;
    }
    if (this.status === 'online') this.lose();
  }

  /** The host went silent or the connection broke: retry the room for a while. */
  private lose(): void {
    const conn = this.conn;
    this.conn = null;
    if (conn) {
      conn.onClose = null;
      conn.close();
    }
    const now = this.o.clock();
    // Creatures start again from the next welcome.
    this.creatures.clear();
    this.reconnectStartMs = now;
    this.nextAttemptMs = now;
    this.setStatus('reconnecting');
  }

  private async retry(): Promise<void> {
    this.attempting = true;
    try {
      let signaling = this.signaling;
      if (!signaling || signaling.state !== 'open') {
        signaling?.close();
        signaling = this.o.network.signaling();
        this.signaling = signaling;
        await signaling.open(guestPeerId(this.o.build, this.o.randomBytes(8)));
      }
      const conn = await signaling.connect(roomPeerId(this.o.build, this.o.code));
      if (this.status !== 'reconnecting') {
        conn.close();
        return;
      }
      this.attempting = false;
      await this.hello(conn);
    } catch {
      // The next attempt is due after `RECONNECT_INTERVAL_MS`.
    } finally {
      this.attempting = false;
    }
  }

  private end(reason: EndReason): void {
    if (this.status === 'offline') return;
    this.attempt = null;
    this.dispose();
    this.roster.clear();
    this.creatures.clear();
    this.setStatus('offline');
    this.o.listener.onEnd(reason);
  }

  private send(message: GuestMessage): void {
    this.conn?.send(encodeMessage(message));
  }

  private setStatus(status: ClientStatus): void {
    if (status === this.status) return;
    this.status = status;
    this.o.listener.onStatus(status);
  }
}
