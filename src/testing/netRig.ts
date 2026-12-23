// Test helper (unit tests only): a host and guests over the memory transport with a fake
// clock, each guest with its own world built from what the host sent.
import type { Action } from '../actions/actions';
import type { ActionResult, BlockChange } from '../actions/apply';
import type { GameMode, PlayerRecord } from '../actions/playerRecord';
import { createPlayerRecord } from '../actions/playerRecord';
import { findSpawn } from '../world/generation/spawn';
import { getTerrain, terrainChecksum } from '../world/generation/terrain';
import { World } from '../world/World';
import { CLASSIC_GEN, type WorldGen, worldGenOf } from '../world/generation/worldOptions';
import { ClientSession, type ClientStatus, type EndReason } from '../net/ClientSession';
import { HostSession, type PeerEvent } from '../net/HostSession';
import { type MemoryConnection, MemoryNetwork, type MemorySignaling } from '../net/memoryTransport';
import type { Connection, Network, StatsEntry } from '../net/transport';
import type { NetPose, Welcome } from '../net/protocol';
import type { GuestEntry, WorldEdits } from '../save/saveFormat';
import type { WorldStates } from '../world/blockState';
import type { ChestViewers, SessionListener } from '../actions/Session';
import type { StateChange } from '../world/blockState';
import { playerKeyFromBytes, roomPeerId } from '../net/roomCode';
import type { CreatureSim } from '../creatures/CreatureSim';
import { lookForKey } from '../player/looks';
import { worldHash } from '../net/snapshot';
import { EMPTY_PROGRESS, type ProgressOutcome, type WorldProgress } from '../progress/progress';
import type { DamageCause } from '../health/health';
import type { Vitals } from '../health/vitals';
import { sessionStoryOf } from '../actions/storyRunner';
import type { Story } from '../story/story';
import type { SignView } from '../story/signs';
import type { FlagChange, StoryState } from '../story/triggers';
import { type HelpText, english } from '../text/text';

/** One `onFlags` report of a screen (Story rooms a). */
export interface FlagReport {
  flags: string[];
  changes: FlagChange[];
  fired: string[];
  said: string[];
}

/** One `onSign` report of a screen (Story rooms a). */
export interface SignReport {
  cell: { x: number; y: number; z: number };
  view: SignView | null;
}

function flagReport(
  flags: ReadonlySet<string>,
  changes: readonly FlagChange[],
  fired: readonly string[],
  said: readonly HelpText[],
): FlagReport {
  return {
    flags: [...flags].sort(),
    changes: [...changes],
    fired: [...fired],
    said: said.map(english),
  };
}

export const BUILD = 'test123';
export const CODE = 'ABCDEF';

/** Runs all promise callbacks that are due (the sessions' `await`s). */
export function flush(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

export interface Answer {
  action: Action;
  result: ActionResult;
}

export interface RigGuest {
  client: ClientSession;
  world: World | null;
  answers: Answer[];
  blocks: BlockChange[][];
  peers: PeerEvent[];
  statuses: ClientStatus[];
  ends: EndReason[];
  worlds: number;
  key: string;
  /** The last welcome the guest got. */
  welcome: Welcome | null;
  /** The book and the outcomes the guest's screen was told (Adventure). */
  progress: WorldProgress;
  outcomes: ProgressOutcome[];
  /** Chest states and viewers the guest's screen was told (Phase 8 part B3a). */
  states: StateChange[][];
  viewers: ChestViewers[];
  /** Deaths the host told this guest of itself (`died` with its own id, Phase 9B2). */
  deaths: DamageCause[];
  /** Story 3 H1: the words told to this player alone, one list per report. */
  tells: string[][];
  /** Records the guest's screen was told (Phase 9B2: health). */
  records: PlayerRecord[];
  /** Story rooms a: the flag reports and sign views the guest's screen was told. */
  flagReports: FlagReport[];
  signs: SignReport[];
  /** Story rooms a: the order of the screen's flag and progress reports ('flags', 'progress'). */
  order: string[];
  /** Fix Join 1: how the guest's next connections break, one entry per connection made. */
  breaks: (LinkBreak | null)[];
  /** Connections the guest made so far (Fix Join 1). */
  connects: number;
}

export interface RigOptions {
  seed?: number;
  mode?: GameMode;
  minDelayMs?: number;
  maxDelayMs?: number;
  netSeed?: number;
  frozen?: boolean;
  time?: number;
  /** Guests the world remembers (its saved record). */
  guests?: GuestEntry[];
  /** The host world's generator (version 1 if left out). */
  gen?: WorldGen;
  /** The generator of the checksum the host sends, if it is to differ (a forged welcome). */
  checksumGen?: WorldGen;
  /** The world's task book when the room opens (Adventure). */
  progress?: WorldProgress;
  /** The host's record when the room opens; a fresh one if left out. */
  hostRecord?: PlayerRecord;
  /** The room's creatures (Phase 9 part A2); none if left out. */
  creatures?: CreatureSim;
  /** The host's vitals when the room opens (Phase 9B2); fresh if left out. */
  hostVitals?: Vitals;
  /** Chunks the host has loaded around the origin: −r…r (2 if left out). */
  hostChunks?: number;
  /** Story rooms a: the chunk the host's loaded chunks are centred on (the origin's if left out). */
  hostCenter?: [cx: number, cz: number];
  /** False: a stepped clock as in test mode, no heartbeat or join timeouts (Test 1c). */
  timeouts?: boolean;
  /** Story rooms a: a story world of this story (generator 5, its seed; `gen` ignored). */
  story?: Story;
  /** Story rooms a: the story state the room opens with (decision 12). */
  storyState?: StoryState;
  /** Story 3 H1: the host world's saved edits and block states. */
  saved?: { edits: WorldEdits; states: WorldStates };
  /** Story 3 H2: the host's world, made by the caller (a bot's; its chunks stay as they are). */
  world?: World;
  /** Story 3 H2: the host's screen (a bot): told what the rig notes, after it. */
  hostScreen?: SessionListener;
}

/**
 * Fix Join 1: how one of a guest's connections breaks during its join. `open`: the channel
 * closes on both sides right after it opened (before `hello`); `welcome`: the guest's end
 * closes as the host's first message arrives and the host learns it; `welcome-silent`:
 * the same, but the host's end stays open (it never learns).
 */
export type LinkBreak = 'open' | 'welcome' | 'welcome-silent';

/** A guest's end of a memory connection that breaks as planned. */
class BreakingConnection implements Connection {
  onMessage: ((text: string) => void) | null = null;
  onClose: (() => void) | null = null;
  private readonly inner: MemoryConnection;
  private broken = false;

  constructor(inner: MemoryConnection, plan: LinkBreak | undefined) {
    this.inner = inner;
    inner.onClose = () => this.onClose?.();
    inner.onMessage = (text) => {
      if (this.broken) return;
      if (plan === 'welcome') {
        this.inner.close();
        return;
      }
      if (plan === 'welcome-silent') {
        this.broken = true;
        this.inner.open = false;
        this.inner.closed?.();
        this.onClose?.();
        return;
      }
      this.onMessage?.(text);
    };
    if (plan === 'open') inner.close();
  }

  get remoteId(): string {
    return this.inner.remoteId;
  }

  get open(): boolean {
    return this.inner.open;
  }

  send(text: string): void {
    this.inner.send(text);
  }

  close(): void {
    this.inner.close();
  }

  bufferedAmount(): number {
    return this.inner.bufferedAmount();
  }

  stats(): Promise<StatsEntry[] | null> {
    return this.inner.stats();
  }
}

/** The fake wall clock of a rig: milliseconds since 1970 at its start, plus the fake time. */
export const RIG_EPOCH_MS = 1_800_000_000_000;

export class Rig {
  readonly net: MemoryNetwork;
  readonly world: World;
  private readonly timeouts: boolean | undefined;
  readonly host: HostSession;
  readonly hostSignaling: MemorySignaling;
  hostPose: NetPose;
  /** The host's player flies or holds break (read like its pose). */
  hostFlags: { fly: boolean; busy: boolean; held?: number } = { fly: false, busy: false };
  readonly hostAnswers: Answer[] = [];
  readonly hostPeers: PeerEvent[] = [];
  hostRecord: PlayerRecord;
  /** The book and the outcomes the host's screen was told (Adventure). */
  hostProgress: WorldProgress;
  readonly hostOutcomes: ProgressOutcome[] = [];
  /** Chest viewers the host's screen was told (Phase 8 part B3a). */
  readonly hostViewers: ChestViewers[] = [];
  /** Deaths the host's screen was told of without a result (`onDeath`, Phase 9B2). */
  readonly hostDeaths: DamageCause[] = [];
  /** Story 3 H1: the words told to the host's own player alone. */
  readonly hostTells: string[][] = [];
  /** Story rooms a: the flag reports and sign views the host's screen was told. */
  readonly hostFlagReports: FlagReport[] = [];
  readonly hostSigns: SignReport[] = [];
  readonly guests: RigGuest[] = [];
  private keyCounter = 1;
  private idCounter = 0;

  constructor(options: RigOptions = {}) {
    this.timeouts = options.timeouts;
    const story = options.story;
    const seed = story ? story.seed : (options.seed ?? 1337);
    const mode = options.mode ?? 'creative';
    this.net = new MemoryNetwork({
      seed: options.netSeed ?? 1,
      minDelayMs: options.minDelayMs ?? 5,
      maxDelayMs: options.maxDelayMs ?? 20,
    });
    const gen: WorldGen = story
      ? { version: 5, story: story.id, base: story.base }
      : (options.gen ?? CLASSIC_GEN);
    this.world = options.world ?? new World(seed, gen, options.saved?.edits, options.saved?.states);
    const spawn = findSpawn(getTerrain(seed, gen));
    const r = options.hostChunks ?? (options.world ? -1 : 2);
    const screen = options.hostScreen;
    for (let cz = -r; cz <= r; cz++) {
      for (let cx = -r; cx <= r; cx++) {
        this.world.generate(
          cx + (options.hostCenter?.[0] ?? 0),
          cz + (options.hostCenter?.[1] ?? 0),
        );
      }
    }
    this.hostPose = { x: spawn.x + 0.5, y: spawn.y, z: spawn.z + 0.5, yaw: 0, pitch: 0 };
    this.hostRecord = options.hostRecord ?? createPlayerRecord(mode);
    this.hostProgress = options.progress ?? EMPTY_PROGRESS;
    this.host = new HostSession({
      build: BUILD,
      world: this.world,
      mode,
      worldName: 'Shared',
      checksum: terrainChecksum(seed, options.checksumGen ?? gen),
      hostName: 'Hosta',
      hostKey: playerKeyFromBytes([0xff]),
      hostRecord: this.hostRecord,
      hostPose: () => this.hostPose,
      hostLook: 4,
      hostFlags: () => this.hostFlags,
      time: options.time ?? 0.25,
      frozen: options.frozen ?? false,
      clock: () => this.net.nowMs,
      timeouts: options.timeouts,
      wallClock: () => RIG_EPOCH_MS + this.net.nowMs,
      guests: options.guests,
      progress: options.progress,
      creatures: options.creatures,
      hostVitals: options.hostVitals,
      story: story ? { config: sessionStoryOf(story), state: options.storyState } : null,
      listener: {
        onBlocks: () => {},
        onPlayer: (record) => {
          this.hostRecord = record;
          screen?.onPlayer(record);
        },
        onResult: (action, result) => {
          this.hostAnswers.push({ action, result });
          screen?.onResult(action, result);
        },
        onProgress: (progress, outcomes) => {
          this.hostProgress = progress;
          this.hostOutcomes.push(...outcomes);
          screen?.onProgress?.(progress, outcomes);
        },
        onPeer: (event) => this.hostPeers.push(event),
        onViewers: (viewers) => this.hostViewers.push(viewers),
        onDeath: (cause) => {
          this.hostDeaths.push(cause);
          screen?.onDeath?.(cause);
        },
        onTell: (codes) => this.hostTells.push([...codes]),
        onFlags: (flags, changes, fired, said) => {
          this.hostFlagReports.push(flagReport(flags, changes, fired, said));
          screen?.onFlags?.(flags, changes, fired, said);
        },
        onSign: (cell, view) => {
          this.hostSigns.push({ cell: { ...cell }, view });
          screen?.onSign?.(cell, view);
        },
      },
    });
    this.hostSignaling = this.net.signaling();
    this.hostSignaling.onConnection = (conn) => this.host.accept(conn);
  }

  async open(): Promise<void> {
    await this.settle(this.hostSignaling.open(roomPeerId(BUILD, CODE)));
  }

  /** Runs the clock until `promise` settles (at most a minute of fake time). */
  async settle<T>(promise: Promise<T>): Promise<T> {
    let done = false;
    const watched = promise.finally(() => {
      done = true;
    });
    for (let t = 0; t < 60_000 && !done; t += 10) await this.run(10);
    return watched;
  }

  /** A guest that has not joined yet. */
  guest(
    options: {
      key?: string;
      name?: string;
      look?: number;
      build?: string;
      checksum?: number;
      /** Render distance told to the host (8 if left out). */
      view?: number;
    } = {},
  ): RigGuest {
    const key = options.key ?? playerKeyFromBytes([this.keyCounter++]);
    const guest: RigGuest = {
      client: null as unknown as ClientSession,
      world: null,
      answers: [],
      blocks: [],
      peers: [],
      statuses: [],
      ends: [],
      worlds: 0,
      key,
      welcome: null,
      progress: EMPTY_PROGRESS,
      outcomes: [],
      states: [],
      viewers: [],
      deaths: [],
      tells: [],
      records: [],
      flagReports: [],
      signs: [],
      order: [],
      breaks: [],
      connects: 0,
    };
    guest.client = new ClientSession({
      network: this.guestNetwork(guest),
      build: options.build ?? BUILD,
      key,
      name: options.name ?? `Guest${this.keyCounter}`,
      look: options.look ?? lookForKey(key),
      code: CODE,
      randomBytes: (n) =>
        Array.from({ length: n }, (_, i) =>
          i === 0 ? ++this.idCounter : (key.charCodeAt(i) ?? 0),
        ),
      clock: () => this.net.nowMs,
      timeouts: this.timeouts,
      view: options.view,
      checksum: (seed, gen) => options.checksum ?? terrainChecksum(seed, gen),
      listener: {
        onWorld: (welcome, edits, states) => {
          guest.welcome = welcome;
          const gen: WorldGen | null = welcome.story
            ? { version: 5, story: welcome.story.id, base: welcome.story.base }
            : worldGenOf(welcome.generatorVersion, welcome.options);
          if (!gen) throw new Error('The welcome has no known generator');
          guest.world = new World(welcome.seed, gen, edits, states);
          // The chunks around the start, as the guest's chunk manager would load them.
          for (let cz = -2; cz <= 2; cz++) {
            for (let cx = -2; cx <= 2; cx++) guest.world.generate(cx, cz);
          }
          guest.worlds++;
          return guest.world;
        },
        onBlocks: (changes) => guest.blocks.push([...changes]),
        onStates: (changes) => guest.states.push([...changes]),
        onViewers: (viewers) => guest.viewers.push(viewers),
        onPlayer: (record) => guest.records.push(record),
        onDeath: (cause) => guest.deaths.push(cause),
        onTell: (codes) => guest.tells.push([...codes]),
        onFlags: (flags, changes, fired, said) => {
          guest.flagReports.push(flagReport(flags, changes, fired, said));
          guest.order.push('flags');
        },
        onSign: (cell, view) => guest.signs.push({ cell: { ...cell }, view }),
        onResult: (action, result) => guest.answers.push({ action, result }),
        onProgress: (progress, outcomes) => {
          guest.progress = progress;
          guest.outcomes.push(...outcomes);
          guest.order.push('progress');
        },
        onPeer: (event) => guest.peers.push(event),
        onStatus: (status) => guest.statuses.push(status),
        onEnd: (reason) => guest.ends.push(reason),
      },
    });
    this.guests.push(guest);
    return guest;
  }

  /** The memory network as one guest sees it: its connections break as `breaks` plans. */
  private guestNetwork(guest: RigGuest): Network {
    return {
      directory: this.net.directory(),
      signaling: () => {
        const signaling = this.net.signaling();
        const connect = signaling.connect.bind(signaling);
        signaling.connect = async (remoteId) => {
          const conn = await connect(remoteId);
          guest.connects++;
          const plan = guest.breaks.shift() ?? undefined;
          // An unplanned connection stays the memory transport's own (tests that reach it).
          return plan ? new BreakingConnection(conn as MemoryConnection, plan) : conn;
        };
        return signaling;
      },
    };
  }

  /** Joins a guest and runs the clock until it settles; returns the error reason or null. */
  async join(guest: RigGuest, ms = 400): Promise<string | null> {
    let outcome: string | null | undefined;
    guest.client.join().then(
      () => {
        outcome = null;
      },
      (error: { reason?: string }) => {
        outcome = error.reason ?? 'error';
      },
    );
    for (let t = 0; t < ms && outcome === undefined; t += 10) await this.run(10);
    if (outcome === undefined) throw new Error('join did not settle');
    return outcome;
  }

  /** Advances the clock in steps of 10 ms, updating everyone, and lets promises run. */
  async run(ms: number, frames = true): Promise<void> {
    for (let left = ms; left > 0; left -= 10) {
      this.net.advance(Math.min(10, left));
      if (frames) this.host.update(this.net.nowMs);
      for (const g of this.guests) g.client.update(this.net.nowMs);
      await flush();
    }
  }

  /** The same without a pause for promises, up to a time: for a bot, whose play is synchronous. */
  runNow(untilMs: number): void {
    while (this.net.nowMs < untilMs) {
      this.net.advance(Math.min(10, untilMs - this.net.nowMs));
      this.host.update(this.net.nowMs);
      for (const g of this.guests) g.client.update(this.net.nowMs);
    }
  }

  hostHash(): number {
    return worldHash(this.world.edits, this.world.states);
  }

  guestHash(guest: RigGuest): number {
    return guest.world ? worldHash(guest.world.edits, guest.world.states) : -1;
  }
}
