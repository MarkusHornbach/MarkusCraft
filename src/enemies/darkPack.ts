// The Murklings of one dark area (Trial 1d): who may bite and when, where they wait, how they move.
import {
  MIDNIGHT_GRACE_GAP,
  MURKLING_APPEAR_MIN,
  MURKLING_AWAKE_MAX,
  MURKLING_BITERS,
  MURKLING_BITE_EVERY_MS,
  MURKLING_COOLDOWN_MS,
  MURKLING_FLEE_MAX,
  MURKLING_FOLLOW,
  MURKLING_PROWL_SPEED,
  MURKLING_REACH,
  MURKLING_SPEED,
  MURKLING_STRIKE_DY,
  MURKLING_WAIT_GAP,
  MURKLING_WINDUP_MS,
  SLEEP_TORCH_STEPS,
  SPRINT_SPEED,
} from '../game/config';
import {
  type Creature,
  CreatureState,
  NO_TARGET,
  type PlayerPoint,
  planar,
} from '../creatures/brain';
import { type CreatureWorld, isStandingCell, stepCreature } from '../creatures/creaturePhysics';
import { type DarkNear, type Side, sideOf } from '../health/rest';
import type { MidnightHold } from '../story/midnight';
import { type CreatureGround, feetInGround, groundsMeet } from '../creatures/ground';
import { DarkGrid, NO_WAY } from './darkGrid';
import { type HostileStats, boxGap } from './hostile';
import { safeLight } from './safeLight';
import type { StrikeList } from './strikes';
import { toChunkCoord } from '../world/chunk';

type Cell = readonly [x: number, y: number, z: number];

/** The four cells beside one. */
const BESIDE = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** Whether every chunk within `reach` of a column is loaded and lit. */
function litRound(world: CreatureWorld, x: number, z: number, reach: number): boolean {
  for (let cz = toChunkCoord(z - reach); cz <= toChunkCoord(z + reach); cz++)
    for (let cx = toChunkCoord(x - reach); cx <= toChunkCoord(x + reach); cx++)
      if ((world.changedAt?.(cx, cz) ?? -1) < 0) return false;
  return true;
}

/** Distance of a point to the nearest player (blocks, all three axes). */
function gapTo(players: readonly PlayerPoint[], x: number, y: number, z: number): number {
  let best = Infinity;
  for (let k = 0; k < players.length; k++) {
    const p = players[k];
    const dx = p.x - x;
    const dy = p.y - y;
    const dz = p.z - z;
    const d = dx * dx + dy * dy + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/** A dark area as the sim gets it (`darkAreasOf`, `src/story/dark.ts`). */
export interface PlacedDark {
  readonly id: number;
  /** The story area's name (Story 3 H6: what a death remembers). */
  readonly area?: string;
  readonly ground: CreatureGround;
  readonly count: number;
  /** Story 3 H3: awake by night only; by day nothing of it is read. */
  readonly night?: boolean;
  /** Story 3 H3: only cells one can walk to from the edge of the box (`DarkGrid`). */
  readonly onFoot?: boolean;
}

/** Players one pack follows at most (a room has four). */
const PLAYERS_MAX = 8;
/** Feet above the floor still count as on it: a jump. */
const JUMP_CELLS = 2;
/** The one whose turn is near comes this close (blocks between the boxes). */
const NEAR_GAP = 0.6;
/** A wind-up starts when the target can be in reach at its end, even one that runs away. */
const START_GAP = MURKLING_REACH + ((MURKLING_SPEED - SPRINT_SPEED) * MURKLING_WINDUP_MS) / 1000;
/** Murklings each of the nearest pockets gets, so that two can bite by turns there. */
const POCKET_WANTS = 2;
/** At its place within this distance (blocks). */
const ARRIVED = 0.15;
/** Turning speed, radians per second. */
const TURN_RATE = 12;

/** What the pack knows of one player: since when it stands in the dark, when the next bite is due. */
interface Prey {
  id: number;
  /** Its cell in the grid while it is hunted, or `NO_WAY`. */
  cell: number;
  dueMs: number;
  /** Creatures now in the wind-up or the rest after a bite on it. */
  biters: number;
  winding: number;
  point: PlayerPoint | null;
}

/**
 * One area's pack. The sim owns the creatures (its pool draws, picks and hits them as any other);
 * the pack decides for them. `update` once per tick, then `step` per creature. No allocation
 * after construction.
 */
export class DarkPack {
  readonly grid: DarkGrid;
  readonly count: number;
  /** Whether the grid is worked out and at least one home exists (else the area is empty). */
  private ready = false;
  private day = true;
  /** The area's world at the last update: asked itself while the grid is behind it. */
  private view: CreatureWorld | null = null;
  private readonly prey: Prey[] = [];
  private preyCount = 0;
  private hunted = 0;
  /** Distance of each player to the pockets, worked out at the think rate. */
  private readonly pocketNear: Float64Array;
  private readonly pocketHas: Int16Array;
  /** Creatures of this pack in the sim's list, refreshed each tick. */
  private readonly members: Creature[] = [];
  private memberCount = 0;
  /** Story 3 H4: what the waking at midnight holds it to now, or null (`CreatureSim.setMidnight`). */
  private hold: MidnightHold | null = null;
  /** The one too many while fewer may be awake: it goes with its next step. */
  private surplus: Creature | null = null;
  /** Counters for tests: grids worked out, creatures that came up at another place. */
  rebuilds = 0;
  moved = 0;

  constructor(readonly place: PlacedDark) {
    this.grid = new DarkGrid(place.ground, place.onFoot === true);
    this.count = Math.max(1, Math.min(MURKLING_AWAKE_MAX, Math.floor(place.count)));
    for (let i = 0; i < PLAYERS_MAX; i++) {
      this.prey.push({ id: -1, cell: NO_WAY, dueMs: 0, biters: 0, winding: 0, point: null });
    }
    const pocketsMax = this.grid.homes.length;
    this.pocketNear = new Float64Array(pocketsMax);
    this.pocketHas = new Int16Array(pocketsMax);
  }

  /** Horizontal distance from a player to the area's box (0 above, below or inside it). */
  distanceTo(p: { readonly x: number; readonly z: number }): number {
    const g = this.grid;
    const ax = p.x < g.x0 ? g.x0 - p.x : p.x > g.x0 + g.sx ? p.x - g.x0 - g.sx : 0;
    const az = p.z < g.z0 ? g.z0 - p.z : p.z > g.z0 + g.sz ? p.z - g.z0 - g.sz : 0;
    return planar(ax, az);
  }

  /** Where the area's blocks and light are read (a room's host has two worlds, Story 3 H2). */
  private source(world: CreatureWorld): CreatureWorld {
    return world.darkView?.(this.place.id) ?? world;
  }

  /** Its camp went to sleep: whatever changes until it wakes, the grid is worked out again. */
  asleep(): void {
    this.ready = false;
    this.view = null;
    this.grid.forget();
  }

  /** Story 3 H3: whether it may be awake at this time of day. */
  isOut(day: boolean): boolean {
    return !(this.place.night === true && day);
  }

  /** Whether the whole area is loaded and lit: only then the pack is awake. */
  loaded(world: CreatureWorld): boolean {
    return this.grid.loaded(this.source(world));
  }

  /**
   * Story 3 H3: whether nobody may sleep at a fire: a place of a Murkling's within `steps`
   * walked steps of it, or not known yet. The fire may lie outside the area's box. Where the
   * whole area is not loaded (a small render distance) the grid never gets whole: then the light
   * round the fire decides, and any dark cell of the area counts. The answer names a place
   * (H13), so that the fire can tell the player where a light is missing.
   */
  nearFire(
    x: number,
    y: number,
    z: number,
    steps: number,
    world: CreatureWorld | null,
    day: boolean,
  ): DarkNear {
    const g = this.grid;
    if (x < g.x0 - steps || x >= g.x0 + g.sx + steps) return false;
    if (y < g.y0 - steps || y >= g.y0 + g.sy + steps) return false;
    if (z < g.z0 - steps || z >= g.z0 + g.sz + steps) return false;
    if (world === null) return true;
    if (g.whole) {
      const place = (cx: number, cy: number, cz: number): boolean => {
        const i = g.cellAt(cx, cy, cz);
        return i !== NO_WAY && g.pocketOf(i) !== NO_WAY;
      };
      return this.placeWithin(x, y, z, steps, world, place);
    }
    const from = this.source(world);
    if (g.loaded(from) || !litRound(from, x, z, steps)) return true;
    return this.placeWithin(
      x,
      y,
      z,
      steps,
      world,
      (cx, cy, cz) => g.index(cx, cy, cz) >= 0 && !safeLight(from.lightAt?.(cx, cy, cz) ?? 0, day),
    );
  }

  /**
   * The walk from a fire (a block), through light or dark, by the steps a Murkling can take. Of the
   * places met it names the one about `SLEEP_TORCH_STEPS` from the fire: a torch there lights most.
   */
  private placeWithin(
    fx: number,
    fy: number,
    fz: number,
    steps: number,
    land: CreatureWorld,
    place: (x: number, y: number, z: number) => boolean,
  ): DarkNear {
    const met = new Set<string>();
    const dark = new Set<Side>();
    let best: Cell | null = null;
    let off = Infinity;
    let edge: Cell[] = [];
    const go = (x: number, y: number, z: number, to: Cell[]): boolean => {
      if (!isStandingCell(land, x, y, z, 1)) return false;
      const key = `${x},${y},${z}`;
      if (!met.has(key)) to.push([x, y, z]);
      met.add(key);
      return true;
    };
    // The first step is the one off the fire.
    for (const [dx, dz] of BESIDE)
      for (let dy = -1; dy <= 1; dy++) go(fx + dx, fy + dy, fz + dz, edge);
    for (let n = 1; n <= steps && edge.length > 0; n++) {
      const next: Cell[] = [];
      for (const [x, y, z] of edge) {
        if (place(x, y, z)) {
          dark.add(sideOf(x - fx, z - fz));
          const d = Math.abs(planar(x - fx, z - fz) - SLEEP_TORCH_STEPS);
          if (d < off) {
            off = d;
            best = [x, y, z];
          }
        }
        for (const [dx, dz] of BESIDE) {
          if (go(x + dx, y, z + dz, next)) continue;
          if (!land.isSolidAt(x, y + 1, z) && go(x + dx, y + 1, z + dz, next)) continue;
          if (!land.isSolidAt(x + dx, y, z + dz)) go(x + dx, y - 1, z + dz, next);
        }
      }
      edge = next;
    }
    return best ? { at: best, sides: dark.size } : false;
  }

  /** Creatures the area can hold now: none without room for the distance from the light. */
  get wanted(): number {
    return this.ready ? this.limit : 0;
  }

  /** Creatures awake at most: fewer while the home's bowl is cold (Story 3 H4). */
  private get limit(): number {
    return Math.min(this.count, this.hold?.awake ?? this.count);
  }

  /** Story 3 H4: holds the pack back if its area touches the home; null lets it go. */
  setHold(hold: MidnightHold | null): void {
    this.hold = hold !== null && groundsMeet(hold.home, this.place.ground) ? hold : null;
  }

  /** The one farthest from every player if more are awake than may be, else null. */
  private farthest(players: readonly PlayerPoint[]): Creature | null {
    let alive = 0;
    let best: Creature | null = null;
    let far = -1;
    for (let i = 0; i < this.memberCount; i++) {
      const c = this.members[i];
      if (c.state === CreatureState.DYING) continue;
      alive++;
      const d = gapTo(players, c.x, c.y, c.z);
      if (d <= far) continue;
      far = d;
      best = c;
    }
    return alive > this.limit ? best : null;
  }

  /** Whether feet at a point of the area stand in safe light (as the bites see it). */
  isSafe(p: { readonly x: number; readonly y: number; readonly z: number }): boolean {
    return this.preyCell(p) === NO_WAY;
  }

  /** The dark standing cell a player stands on or jumps over, or `NO_WAY`. */
  private preyCell(p: { readonly x: number; readonly y: number; readonly z: number }): number {
    if (!this.ready || !feetInGround(this.place.ground, p)) return NO_WAY;
    if (!this.grid.whole && this.view) return this.darkCell(p, this.view);
    const i = this.grid.under(p.x, p.y, p.z, JUMP_CELLS);
    return i === NO_WAY || this.grid.isLit(i) ? NO_WAY : i;
  }

  /** `preyCell` from the world itself: a torch just set protects before the grid knows it. */
  private darkCell(
    p: { readonly x: number; readonly y: number; readonly z: number },
    world: CreatureWorld,
  ): number {
    const x = Math.floor(p.x);
    const z = Math.floor(p.z);
    const top = Math.floor(p.y + 1e-6);
    for (let y = top; y >= top - JUMP_CELLS; y--) {
      const i = this.grid.index(x, y, z);
      if (i < 0 || !isStandingCell(world, x, y, z, 1)) continue;
      // Roofs and closed rooms are nobody's ground, as the grid in use knows.
      if (this.place.onFoot === true && this.grid.cellAt(x, y, z) === NO_WAY) return NO_WAY;
      return safeLight(world.lightAt?.(x, y, z) ?? 0, this.day) ? NO_WAY : i;
    }
    return NO_WAY;
  }

  private preyOf(id: number): Prey | null {
    for (let i = 0; i < this.preyCount; i++) if (this.prey[i].id === id) return this.prey[i];
    return null;
  }

  /**
   * Once per tick before the creatures: the grid after a change of light or blocks, who is in
   * the dark, whose turn it is to bite, and (at the think rate) where the waiting ones stand.
   */
  update(
    creatures: readonly Creature[],
    count: number,
    campId: number,
    players: readonly PlayerPoint[],
    world: CreatureWorld,
    day: boolean,
    nowMs: number,
    thinking: boolean,
  ): void {
    const from = this.source(world);
    if (!this.grid.note(from)) {
      this.asleep();
      return;
    }
    this.view = from;
    this.day = day;
    const rebuilt = this.grid.work(from, day);
    if (rebuilt) {
      this.ready = this.grid.homeCount > 0;
      this.rebuilds++;
    }
    this.memberCount = 0;
    for (let i = 0; i < count; i++) {
      if (creatures[i].campId !== campId) continue;
      this.members[this.memberCount++] = creatures[i];
    }
    this.surplus = this.hold === null ? null : this.farthest(players);
    this.watch(players, nowMs, rebuilt);
    for (let i = 0; i < this.preyCount; i++) this.callBiter(this.prey[i], nowMs);
    if (thinking && this.ready) this.settle(players);
  }

  /** Who stands in the dark now; the ways to them after a step into another cell. */
  private watch(players: readonly PlayerPoint[], nowMs: number, rebuilt: boolean): void {
    let changed = rebuilt;
    this.hunted = 0;
    const n = players.length < PLAYERS_MAX ? players.length : PLAYERS_MAX;
    if (n !== this.preyCount) changed = true;
    this.preyCount = n;
    for (let i = 0; i < n; i++) {
      const p = players[i];
      const q = this.prey[i];
      const id = p.id ?? i;
      if (q.id !== id) {
        q.id = id;
        q.cell = NO_WAY;
      }
      const cell = p.target === true && this.hold?.calm !== true ? this.preyCell(p) : NO_WAY;
      if (cell !== q.cell) changed = true;
      // The step into the dark starts the clock; back in the light it stops.
      if (q.cell === NO_WAY && cell !== NO_WAY) q.dueMs = nowMs + MURKLING_BITE_EVERY_MS;
      q.cell = cell;
      q.point = p;
      if (cell !== NO_WAY) this.hunted++;
      q.biters = 0;
      q.winding = 0;
    }
    for (let i = 0; i < this.memberCount; i++) {
      const c = this.members[i];
      if (c.state === CreatureState.RECOVER && nowMs >= c.stateUntilMs)
        c.state = CreatureState.CHASE;
      if (c.state !== CreatureState.WINDUP && c.state !== CreatureState.RECOVER) continue;
      const q = this.preyOf(c.targetId);
      if (!q) continue;
      q.biters++;
      if (c.state === CreatureState.WINDUP) q.winding++;
    }
    if (!changed) return;
    this.grid.beginHunt();
    for (let i = 0; i < n; i++)
      if (this.prey[i].cell !== NO_WAY) this.grid.addPrey(this.prey[i].cell);
    this.grid.endHunt();
  }

  /** When a bite is due in a wind-up's time, the nearest free one that can reach starts it. */
  private callBiter(q: Prey, nowMs: number): void {
    const p = q.point;
    if (q.cell === NO_WAY || p === null) return;
    if (nowMs < q.dueMs - MURKLING_WINDUP_MS) return;
    if (q.winding > 0 || q.biters >= MURKLING_BITERS) return;
    let best: Creature | null = null;
    let bestGap = START_GAP;
    for (let i = 0; i < this.memberCount; i++) {
      const c = this.members[i];
      if (c.state !== CreatureState.CHASE || c.targetId !== q.id) continue;
      const gap = boxGap(c, p.x, p.z);
      if (gap > bestGap || Math.abs(p.y - c.y) > MURKLING_STRIKE_DY) continue;
      best = c;
      bestGap = gap;
    }
    if (best === null) return;
    best.state = CreatureState.WINDUP;
    best.windupStartMs = nowMs;
    best.stateUntilMs = nowMs + MURKLING_WINDUP_MS;
  }

  /**
   * Where the waiting ones stand (the think rate): the pockets nearest to a player hold at
   * least two each, taken from pockets farther away; within a pocket they stand on the home cells
   * nearest to the player. Nobody comes up in a pocket somebody is hunted in.
   */
  private settle(players: readonly PlayerPoint[]): void {
    this.settleCounts(players);
    const want = this.poorest(false);
    if (want !== NO_WAY) {
      const c = this.spare();
      if (c && this.putAt(c, want, players)) {
        this.moved++;
        c.snapped = true;
      }
    }
    for (let i = 0; i < this.memberCount; i++) {
      const c = this.members[i];
      if (c.state === CreatureState.IDLE) this.post(c, players);
    }
  }

  private pocketOfCreature(c: Creature): number {
    const i = this.grid.under(c.x, c.y, c.z, 1);
    return i === NO_WAY ? NO_WAY : this.grid.pocketOf(i);
  }

  /** Whether a player is hunted in the pocket. */
  private huntedIn(pocket: number): boolean {
    for (let i = 0; i < this.preyCount; i++) {
      const cell = this.prey[i].cell;
      if (cell !== NO_WAY && this.grid.pocketOf(cell) === pocket) return true;
    }
    return false;
  }

  /**
   * The nearest pocket within `MURKLING_FOLLOW` of a player with fewer than `POCKET_WANTS`
   * creatures; `any`: else simply the nearest one (a creature that comes back).
   */
  private poorest(any: boolean): number {
    const { pocketNear, pocketHas, grid } = this;
    let best = NO_WAY;
    let nearest = NO_WAY;
    for (let k = 0; k < grid.pockets; k++) {
      if (nearest === NO_WAY || pocketNear[k] < pocketNear[nearest]) nearest = k;
      if (pocketNear[k] > MURKLING_FOLLOW || pocketHas[k] >= POCKET_WANTS) continue;
      if (!any && this.huntedIn(k)) continue;
      if (best === NO_WAY || pocketNear[k] < pocketNear[best]) best = k;
    }
    return best === NO_WAY && any ? nearest : best;
  }

  /** A waiting creature its pocket can spare: of the farthest pocket that has one, or null. */
  private spare(): Creature | null {
    const { pocketNear, pocketHas } = this;
    const pocketsServed = Math.floor(this.memberCount / POCKET_WANTS);
    let best: Creature | null = null;
    let far = -1;
    for (let i = 0; i < this.memberCount; i++) {
      const c = this.members[i];
      if (c.state !== CreatureState.IDLE) continue;
      const k = this.pocketOfCreature(c);
      if (k === NO_WAY || this.huntedIn(k)) continue;
      const own = pocketNear[k] <= MURKLING_FOLLOW && this.rank(k) < pocketsServed;
      if (own && pocketHas[k] <= POCKET_WANTS) continue;
      if (pocketNear[k] <= far) continue;
      far = pocketNear[k];
      best = c;
    }
    return best;
  }

  /** How many pockets lie nearer to a player than pocket `k`. */
  private rank(k: number): number {
    let n = 0;
    for (let j = 0; j < this.grid.pockets; j++) if (this.pocketNear[j] < this.pocketNear[k]) n++;
    return n;
  }

  /** Distance of a cell's centre to the nearest player (blocks, all three axes). */
  private nearest(i: number, players: readonly PlayerPoint[]): number {
    return gapTo(players, this.grid.xOf(i) + 0.5, this.grid.yOf(i), this.grid.zOf(i) + 0.5);
  }

  /** Story 3 H4: how far everybody keeps from the players now (blocks): in the calm only. */
  private get keepOff(): number {
    return this.hold?.calm === true ? MIDNIGHT_GRACE_GAP : 0;
  }

  /** Whether another creature stands on, or is on its way to, cell `i`. */
  private taken(i: number, except: Creature): boolean {
    const x = this.grid.xOf(i) + 0.5;
    const z = this.grid.zOf(i) + 0.5;
    for (let k = 0; k < this.memberCount; k++) {
      const c = this.members[k];
      if (c === except || c.state === CreatureState.DYING) continue;
      if (c.targetX === x && c.targetZ === z) return true;
      if (Math.abs(c.x - x) < 0.5 && Math.abs(c.z - z) < 0.5) return true;
    }
    return false;
  }

  /** The free home cell of a pocket nearest to a player, at least `min` from every one; or −1. */
  private bestHome(
    pocket: number,
    c: Creature,
    players: readonly PlayerPoint[],
    min: number,
  ): number {
    const { grid } = this;
    let best = NO_WAY;
    let bestD = Infinity;
    for (let h = 0; h < grid.homeCount; h++) {
      const i = grid.homes[h];
      if (grid.pocketOf(i) !== pocket) continue;
      const d = this.nearest(i, players);
      if (d >= bestD || d < min || this.taken(i, c)) continue;
      best = i;
      bestD = d;
    }
    return best;
  }

  /** Puts a creature on a home cell of a pocket; false without a free one. */
  private putAt(c: Creature, pocket: number, players: readonly PlayerPoint[]): boolean {
    const min = Math.max(MURKLING_APPEAR_MIN, this.keepOff);
    const i = this.bestHome(pocket, c, players, min);
    if (i === NO_WAY) return false;
    c.x = c.px = c.targetX = this.grid.xOf(i) + 0.5;
    c.y = c.py = this.grid.yOf(i);
    c.z = c.pz = c.targetZ = this.grid.zOf(i) + 0.5;
    c.vx = c.vy = c.vz = 0;
    c.groundY = this.grid.yOf(i);
    c.onGround = true;
    c.state = CreatureState.IDLE;
    c.targetId = NO_TARGET;
    return true;
  }

  /** A new or returning creature's place: a pocket that lacks one, else the nearest. */
  appear(c: Creature, players: readonly PlayerPoint[]): boolean {
    if (!this.ready) return false;
    this.settleCounts(players);
    const pocket = this.poorest(true);
    if (pocket === NO_WAY || !this.putAt(c, pocket, players)) return false;
    if (this.memberCount >= this.members.length) this.members.push(c);
    else this.members[this.memberCount] = c;
    this.memberCount++;
    return true;
  }

  /** Each pocket's distance to the nearest player and its creatures. */
  private settleCounts(players: readonly PlayerPoint[]): void {
    const { grid, pocketNear, pocketHas } = this;
    for (let k = 0; k < grid.pockets; k++) {
      pocketNear[k] = Infinity;
      pocketHas[k] = 0;
    }
    for (let h = 0; h < grid.homeCount; h++) {
      const i = grid.homes[h];
      const k = grid.pocketOf(i);
      const d = this.nearest(i, players);
      if (d < pocketNear[k]) pocketNear[k] = d;
    }
    for (let i = 0; i < this.memberCount; i++) {
      const c = this.members[i];
      const k = this.pocketOfCreature(c);
      if (k !== NO_WAY && c.state !== CreatureState.DYING) pocketHas[k]++;
    }
  }

  /** Where a waiting creature goes: the free home cell of its pocket nearest to a player. */
  private post(c: Creature, players: readonly PlayerPoint[]): void {
    const here = this.grid.under(c.x, c.y, c.z, 1);
    if (here === NO_WAY) return;
    const i = this.bestHome(this.grid.pocketOf(here), c, players, this.keepOff);
    if (i === NO_WAY) return;
    // Only for a real gain: two equal cells never make it walk to and fro.
    if (this.nearest(here, players) - this.nearest(i, players) < 1) return;
    const x = this.grid.xOf(i) + 0.5;
    const z = this.grid.zOf(i) + 0.5;
    if (!this.grid.clearLine(here, c.x, c.z, x, z)) return;
    c.targetX = x;
    c.targetZ = z;
  }

  /**
   * One tick of a living creature. False: it is gone (closed in, in a light without a way back
   * into the dark, or held off since midnight) and comes up again elsewhere.
   */
  step(
    c: Creature,
    players: readonly PlayerPoint[],
    world: CreatureWorld,
    dt: number,
    nowMs: number,
    strikes: StrikeList,
    stats: HostileStats,
  ): boolean {
    if (!this.ready || c === this.surplus) return false;
    if (this.keepOff > 0 && gapTo(players, c.x, c.y, c.z) < this.keepOff) return false;
    const { grid } = this;
    const i = grid.under(c.x, c.y, c.z, 1);
    if (i === NO_WAY) return false;
    if (grid.isLit(i)) {
      // A new light: out of it at once, the shortest way; a dark too small for a home takes
      // it in as well, and there it is gone.
      const way = grid.outOfLight(i);
      if (way === NO_WAY || way >= MURKLING_FLEE_MAX) return false;
      this.rest(c, CreatureState.FLEE);
      this.follow(c, 'out', i, dt, world);
      return true;
    }
    const q = this.quarry(c, i);
    if (q === null || q.point === null) {
      if (grid.isHome(i)) {
        if (c.state !== CreatureState.IDLE) {
          this.rest(c, CreatureState.IDLE);
          c.targetX = grid.xOf(i) + 0.5;
          c.targetZ = grid.zOf(i) + 0.5;
        }
        this.move(c, c.targetX, c.targetZ, MURKLING_PROWL_SPEED, dt, world, ARRIVED);
        if (c.vx === 0 && c.vz === 0) this.watchNearest(c, players, dt);
        return true;
      }
      if (grid.homeWay(i) === NO_WAY) return false;
      this.rest(c, CreatureState.RETURN);
      this.follow(c, 'home', i, dt, world);
      return true;
    }
    const p = q.point;
    if (c.state !== CreatureState.WINDUP && c.state !== CreatureState.RECOVER) {
      if (c.state !== CreatureState.CHASE) stats.aggro++;
      c.state = CreatureState.CHASE;
    }
    c.targetId = q.id;
    this.hunt(c, i, p, dt, world);
    if (c.state === CreatureState.WINDUP && nowMs >= c.stateUntilMs) {
      const gap = boxGap(c, p.x, p.z);
      if (gap <= MURKLING_REACH && Math.abs(p.y - c.y) <= MURKLING_STRIKE_DY) {
        strikes.push(c.id, q.id, c.fight.damage);
        stats.strikes++;
        q.dueMs = nowMs + MURKLING_BITE_EVERY_MS;
      } else {
        stats.missed++;
      }
      c.slamMs = nowMs;
      c.windupStartMs = -1;
      c.state = CreatureState.RECOVER;
      c.stateUntilMs = nowMs + MURKLING_COOLDOWN_MS;
    }
    return true;
  }

  /** The hunted player a creature in cell `i` goes for: the nearest with a dark way to it. */
  private quarry(c: Creature, i: number): Prey | null {
    if (this.hunted === 0 || this.grid.preyWay(i) === NO_WAY) return null;
    let best: Prey | null = null;
    let bestD = Infinity;
    for (let k = 0; k < this.preyCount; k++) {
      const q = this.prey[k];
      if (q.cell === NO_WAY || q.point === null) continue;
      if (this.grid.pocketOf(q.cell) !== this.grid.pocketOf(i)) continue;
      const d = planar(q.point.x - c.x, q.point.z - c.z);
      if (d >= bestD) continue;
      best = q;
      bestD = d;
    }
    return best;
  }

  /** Ends a hunt: no target, no wind-up. */
  private rest(
    c: Creature,
    state: typeof CreatureState.FLEE | typeof CreatureState.IDLE | typeof CreatureState.RETURN,
  ): void {
    c.state = state;
    c.targetId = NO_TARGET;
    c.windupStartMs = -1;
  }

  /** Towards the player: straight if nothing is between, else along the ways through the dark. */
  private hunt(c: Creature, i: number, p: PlayerPoint, dt: number, world: CreatureWorld): void {
    const gap = boxGap(c, p.x, p.z);
    const keep = this.isNear(c, gap) ? NEAR_GAP : MURKLING_WAIT_GAP;
    if (gap <= keep) {
      c.vx = c.vz = 0;
      this.face(c, p.x, p.z, dt);
      stepCreature(c, world, dt);
      return;
    }
    if (this.grid.clearLine(i, c.x, c.z, p.x, p.z)) {
      this.move(c, p.x, p.z, MURKLING_SPEED, dt, world, 0);
    } else {
      this.follow(c, 'prey', i, dt, world);
    }
  }

  /** Whether at most one more than the biters' number stands nearer to the same player. */
  private isNear(c: Creature, gap: number): boolean {
    if (c.state === CreatureState.WINDUP) return true;
    let nearer = 0;
    for (let k = 0; k < this.memberCount; k++) {
      const o = this.members[k];
      if (o === c || o.targetId !== c.targetId || o.state === CreatureState.DYING) continue;
      const p = this.preyOf(o.targetId)?.point;
      if (!p) continue;
      const g = boxGap(o, p.x, p.z);
      if (g < gap || (g === gap && o.id < c.id)) nearer++;
    }
    return nearer <= MURKLING_BITERS;
  }

  private follow(
    c: Creature,
    kind: 'home' | 'out' | 'prey',
    i: number,
    dt: number,
    world: CreatureWorld,
  ): void {
    const to = this.grid.ahead(kind, i, c.x, c.z);
    this.move(c, this.grid.xOf(to) + 0.5, this.grid.zOf(to) + 0.5, MURKLING_SPEED, dt, world, 0);
  }

  /** One step of the body towards (x, z), stopping there; it stands within `near`. */
  private move(
    c: Creature,
    x: number,
    z: number,
    speed: number,
    dt: number,
    world: CreatureWorld,
    near: number,
  ): void {
    const dx = x - c.x;
    const dz = z - c.z;
    const d = planar(dx, dz);
    if (d <= near || d < 1e-6) {
      c.vx = c.vz = 0;
    } else {
      const v = d < speed * dt ? d / dt : speed;
      c.vx = (dx / d) * v;
      c.vz = (dz / d) * v;
      this.face(c, x, z, dt);
    }
    stepCreature(c, world, dt);
  }

  private face(c: Creature, x: number, z: number, dt: number): void {
    const dx = x - c.x;
    const dz = z - c.z;
    if (dx * dx + dz * dz < 1e-6) return;
    let delta = Math.atan2(dx, dz) - c.yaw;
    delta -= Math.round(delta / (Math.PI * 2)) * Math.PI * 2;
    const turn = TURN_RATE * dt;
    c.yaw += delta > turn ? turn : delta < -turn ? -turn : delta;
    c.yaw -= Math.round(c.yaw / (Math.PI * 2)) * Math.PI * 2;
  }

  /** A waiting one looks at the nearest player: its eyes show. */
  private watchNearest(c: Creature, players: readonly PlayerPoint[], dt: number): void {
    let best = -1;
    let bestD = Infinity;
    for (let k = 0; k < players.length; k++) {
      const d = planar(players[k].x - c.x, players[k].z - c.z);
      if (d >= bestD) continue;
      best = k;
      bestD = d;
    }
    if (best >= 0) this.face(c, players[best].x, players[best].z, dt);
  }
}
