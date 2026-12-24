// Test helper: players who sleep at `kit-home`, wake at midnight and bring the bowl a log (Story 3 H4).
import { createPlayerRecord } from '../actions/playerRecord';
import { LocalSession, SOLO_PLAYER } from '../actions/Session';
import { sessionStoryOf } from '../actions/storyRunner';
import { type Cell as WalkCell, walkTo } from '../bot/walk';
import { quantile } from '../combat/duel';
import { CreatureState, type PlayerPoint } from '../creatures/brain';
import { boxGap } from '../enemies/hostile';
import { safeLight } from '../enemies/safeLight';
import {
  CREATURE_TICK_STEPS,
  DEATH_OVERLAY_MS,
  FALL_FREE_BLOCKS,
  MIDNIGHT_TIME,
  NIGHT_SECONDS,
  SIM_DT,
  SLEEP_DARK_STEPS,
} from '../game/config';
import { campfireStand } from '../health/respawn';
import { breakTimeMs } from '../items/hardness';
import { Item } from '../items/items';
import { meleeOf } from '../hunting/attack';
import { MovementWorld, type MoveInput, NO_INPUT, stepPlayer } from '../player/physics';
import { createPlayer } from '../player/player';
import { MIDNIGHT, type MidnightValues } from '../story/midnight';
import { KIT_HOME } from '../story/testStories';
import { deriveSeed, mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import { ground, simOf } from './homeNights';
import { type Cell, homeMarker, homeSite } from './homeSite';

export const HOMES = ['ring', 'four', 'wall', 'least', 'gap'] as const;
/**
 * A home made safe enough to sleep: the ring of eight torches; four of them where they still
 * let one sleep; a closed wall with a dark middle; the fewest torches of the ring's places; and
 * those with one of them gone at midnight.
 */
export type HomeKind = (typeof HOMES)[number];

export const WAKERS = ['careful', 'unprepared', 'slow'] as const;
/** A log in the bag; none, so it is cut at the nearest tree; a log, but it stands 15 s first. */
export type Waker = (typeof WAKERS)[number];

const [BX, BY, BZ] = homeMarker('bowl').from;
const LOG = homeMarker('log').from;
const RING = [
  [8, 0],
  [4, 4],
  [0, 8],
  [-4, 4],
  [-8, 0],
  [-4, -4],
  [0, -8],
  [4, -4],
] as const;
const WALL = 6;
/** Longest run (ms): then it counts as this long. */
const LIMIT_MS = 240_000;
const SLOW_MS = 15_000;
/** XP of level 5: 28 health. */
const LEVEL_5_XP = 240;

export interface HomeSiteOf {
  readonly site: ReturnType<typeof homeSite>;
  readonly torches: readonly Cell[];
  /** The torch that goes out at midnight, set again when nobody can sleep. */
  readonly gone: Cell | null;
  readonly wall: boolean;
}

export interface HomeRunResult {
  bites: number;
  lost: number;
  died: number;
  /** From waking at midnight to the rest that lasts till morning. */
  restMs: number;
  slept: boolean;
}

/** Whether a rest at the bowl is allowed with the world as it is. */
function allowed(site: ReturnType<typeof homeSite>): boolean {
  const sim = simOf(site.world);
  const p: PlayerPoint = { x: BX + 1.5, y: BY, z: BZ + 0.5, id: 1, target: true };
  for (let i = 0; i < 60; i++) sim.tick([p], site.view);
  return !sim.darkNearFire(BX, BY, BZ, SLEEP_DARK_STEPS);
}

const torchCell = (site: ReturnType<typeof homeSite>, dx: number, dz: number): Cell => {
  const [x, z] = [BX + dx, BZ + dz];
  return [x, dz === -8 ? BY : ground(site.world, x, z), z];
};

/** The home built, or null where nobody could sleep in it (`four` tries every square). */
export function buildHome(kind: HomeKind): HomeSiteOf | null {
  const site = homeSite();
  const { world } = site;
  const set = (cells: readonly Cell[], id: number): void => {
    for (const [x, y, z] of cells) world.setBlock(x, y, z, id);
  };
  if (kind === 'wall') {
    for (let dx = -WALL; dx <= WALL; dx++)
      for (let dz = -WALL; dz <= WALL; dz++)
        if (Math.max(Math.abs(dx), Math.abs(dz)) === WALL)
          for (let y = BY; y <= BY + 2; y++) world.setBlock(BX + dx, y, BZ + dz, Block.STONE);
    return allowed(site) ? { site, torches: [], gone: null, wall: true } : null;
  }
  if (kind === 'four') {
    // Every square round the bowl, upright or turned.
    for (let a = 4; a <= 10; a++)
      for (let b = 0; b <= a; b++) {
        const cells = [
          [a, b],
          [-b, a],
          [-a, -b],
          [b, -a],
        ]
          .map(([dx, dz]) => torchCell(site, dx, dz))
          .filter(([x, y, z]) => world.getBlock(x, y, z) === Block.AIR);
        if (cells.length < 4) continue;
        set(cells, Block.TORCH);
        if (allowed(site)) return { site, torches: cells, gone: null, wall: false };
        set(cells, Block.AIR);
      }
    return null;
  }
  let torches = RING.map(([dx, dz]) => torchCell(site, dx, dz));
  set(torches, Block.TORCH);
  if (!allowed(site)) return null;
  if (kind === 'ring') return { site, torches, gone: null, wall: false };
  for (const cell of torches.slice()) {
    set([cell], Block.AIR);
    if (allowed(site)) torches = torches.filter((c) => c !== cell);
    else set([cell], Block.TORCH);
  }
  return { site, torches, gone: kind === 'gap' ? torches[0] : null, wall: false };
}

/** One evening, midnight and the rest after it; deterministic, the world is left as it was. */
export function runHome(
  home: HomeSiteOf,
  waker: Waker,
  seed: number,
  index: number,
  values: MidnightValues = MIDNIGHT,
): HomeRunResult {
  const { world, view } = home.site;
  const rng = mulberry32(deriveSeed(seed, index + 1));
  const sim = simOf(world);
  const undo: { x: number; y: number; z: number; id: number }[] = [];
  const change = (x: number, y: number, z: number, id: number): void => {
    undo.unshift({ x, y, z, id: world.getBlock(x, y, z) });
    world.setBlock(x, y, z, id);
  };
  // Beside the bowl, on one of its free sides.
  const sides = [
    [1.5, 0.5],
    [0.5, -0.8],
    [0.5, 1.8],
    [-1.6, 0.5],
  ];
  const [sx, sz] = sides[Math.floor(rng() * sides.length)];
  const p = createPlayer(BX + sx, BY, BZ + sz);
  p.onGround = true;
  let steps = 0;
  const nowMs = (): number => steps * SIM_DT * 1000;
  const slots = createPlayerRecord('gathering').slots.slice();
  slots[0] = { item: Item.STONE_SWORD, count: 1 };
  if (waker !== 'unprepared') slots[1] = { item: Block.LOG, count: 1 };
  let time = 0.6;
  let wokeMs = -1;
  let deadUntil = -1;
  const out: HomeRunResult = { bites: 0, lost: 0, died: 0, restMs: LIMIT_MS, slept: false };
  const pose = () => ({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: 0 });
  const session = new LocalSession(
    { world, mode: 'gathering', pose, nowMs, creatures: () => sim },
    { ...createPlayerRecord('gathering'), xp: LEVEL_5_XP, health: 28, slots, selectedSlot: 0 },
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: () => {},
      onTime: (t) => {
        time = t;
        if (wokeMs < 0) wokeMs = nowMs();
        else {
          out.slept = true;
          out.restMs = nowMs() - wokeMs;
        }
      },
    },
    undefined,
    undefined,
    { ...sessionStoryOf(KIT_HOME, ['home.haunted']), midnight: values },
  );
  const movement = new MovementWorld(world);
  const input: MoveInput = { ...NO_INPUT };
  const player: PlayerPoint = { x: p.x, y: p.y, z: p.z, id: SOLO_PLAYER, target: true };
  const reach = meleeOf(Item.STONE_SWORD).reach;

  /** One step of everything. False: the run is over. */
  const tick = (): boolean => {
    steps++;
    const now = nowMs();
    if (steps % 4 === 0) time = Math.min(1, time + (4 * SIM_DT) / (2 * NIGHT_SECONDS));
    if (time >= 1) time = 0;
    session.noteTime(now);
    session.noteStory({ feet: p, time });
    if (steps % CREATURE_TICK_STEPS === 0) {
      Object.assign(player, { x: p.x, y: p.y, z: p.z, target: now > deadUntil });
      sim.setTime(time);
      sim.step(now, [player], view);
      for (let i = 0; i < sim.strikes.count; i++) {
        const { damage } = sim.strikes.items[i];
        out.bites++;
        out.lost += damage;
        if (!session.damage({ cause: 'creature', amount: damage })) continue;
        out.died++;
        deadUntil = now + DEATH_OVERLAY_MS;
        const stand = campfireStand(session.record.respawn, world);
        if (!stand) throw new Error('nowhere to wake');
        Object.assign(p, { x: stand.x, y: stand.y, z: stand.z, vx: 0, vy: 0, vz: 0 });
      }
    }
    if (now >= session.vitals.hitReadyMs)
      for (let i = 0; i < sim.count; i++) {
        const c = sim.creatures[i];
        if (c.state === CreatureState.DYING || boxGap(c, p.x, p.z) > reach - 0.5) continue;
        session.submit({ kind: 'hit', creature: c.id });
        break;
      }
    stepPlayer(p, input, movement, SIM_DT);
    return !out.slept && now - Math.max(0, wokeMs) < LIMIT_MS;
  };
  const wait = (ms: number): void => {
    Object.assign(input, NO_INPUT);
    for (const end = nowMs() + ms; nowMs() < end && tick(););
  };
  const walk = { block: (x: number, y: number, z: number) => world.getBlock(x, y, z) };
  /** Goes to a cell `goal` accepts; false if there is no way, or it died on the way. */
  const go = (goal: (x: number, y: number, z: number) => boolean): boolean => {
    const path: WalkCell[] = [];
    const start = { x: Math.floor(p.x), y: Math.floor(p.y + 0.01), z: Math.floor(p.z) };
    if (walkTo(walk, start, goal, { path, maxDrop: FALL_FREE_BLOCKS }) === null) return false;
    const deaths = out.died;
    for (const cell of path) {
      const by = nowMs() + 4000;
      while (Math.hypot(cell.x + 0.5 - p.x, cell.z + 0.5 - p.z) > 0.3) {
        p.yaw = Math.atan2(p.x - cell.x - 0.5, p.z - cell.z - 0.5);
        Object.assign(input, { ...NO_INPUT, forward: 1, sprint: true, jump: cell.y > p.y + 0.1 });
        if (!tick() || out.died > deaths || nowMs() > by) return false;
      }
    }
    Object.assign(input, NO_INPUT);
    return true;
  };
  const near = (cell: Cell, r: number) => (x: number, y: number, z: number) =>
    Math.hypot(x - cell[0], y - cell[1], z - cell[2]) <= r;
  const home1 = (): void => {
    for (let i = 0; i < 5 && !go(near([BX, BY, BZ], 2)); i++) wait(500);
  };
  const cold = (): boolean => session.flags.has('midnight.cold');
  const rest = (): void => {
    session.submit({ kind: 'rest', x: BX, y: BY, z: BZ });
  };

  // The evening: the small ones are about; then the rest that ends at midnight.
  wait(4000);
  rest();
  if (wokeMs < 0 || time !== MIDNIGHT_TIME) throw new Error('no midnight');
  if (home.gone) change(...home.gone, Block.AIR);
  // Without a log it thinks longer: what lies in the bag, where is a tree?
  const think = waker === 'unprepared' ? 4000 + rng() * 8000 : 2000 + rng() * 3000;
  wait(waker === 'slow' ? SLOW_MS : think);

  if (waker === 'unprepared') {
    // A gate in the wall: opened on the way out, closed again after the way back.
    const gate: Cell[] = home.wall ? [0, 1].map((dy) => [BX + WALL, BY + dy, BZ]) : [];
    if (gate.length > 0) go(near([BX + WALL - 1, BY, BZ], 1.5));
    for (const [x, y, z] of gate) {
      wait(breakTimeMs(Block.STONE, Item.STONE_PICKAXE) ?? 0);
      change(x, y, z, Block.AIR);
    }
    // Not always the nearest tree: one of the nearest three.
    let skip = Math.floor(rng() * 3);
    const trees: Cell[] = [];
    let log: Cell | null = null;
    const beside = (x: number, y: number, z: number): boolean => {
      // Outside the light.
      if (safeLight(world.getLight(x, y, z) ?? 0, false)) return false;
      for (let dy = 0; dy <= 2; dy++)
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          if (world.getBlock(x + dx, y + dy, z + dz) === Block.LOG) {
            log = [x + dx, y + dy, z + dz];
            if (trees.some((t) => near(t, 3)(x + dx, t[1], z + dz))) continue;
            trees.push(log);
            if (skip-- <= 0) return true;
          }
      return false;
    };
    if (cold() && go(beside) && log !== null) {
      wait(breakTimeMs(Block.LOG) ?? 0);
      if (cold() && out.died === 0) {
        const bag = session.record.slots.slice();
        bag[1] = { item: Block.LOG, count: 1 };
        session.replaceRecord({ ...session.record, slots: bag });
      }
    }
    home1();
    for (const [x, y, z] of gate) {
      wait(300);
      change(x, y, z, Block.STONE);
    }
  }
  while (!out.slept && nowMs() - wokeMs < LIMIT_MS) {
    if (cold()) {
      home1();
      wait(300 + rng() * 700);
      session.submit({ kind: 'place', x: LOG[0], y: LOG[1], z: LOG[2], slot: 1 });
    }
    wait(1000);
    if (out.slept) break;
    home1();
    rest();
    if (out.slept) break;
    // Not allowed: the torch that is gone is set again.
    const { gone } = home;
    if (gone && world.getBlock(...gone) !== Block.TORCH && !cold()) {
      if (go(near(gone, 4))) change(...gone, Block.TORCH);
      home1();
    }
    wait(1500);
  }
  for (const b of undo) world.setBlock(b.x, b.y, b.z, b.id);
  world.setBlock(BX, BY, BZ, Block.CAMPFIRE);
  return out;
}

export interface HomeReadout {
  runs: number;
  /** Runs with at least one bite, and the most health lost in one. */
  bitten: number;
  medianLost: number;
  maxLost: number;
  /** Share of runs with a death. */
  deaths: number;
  medianRestS: number;
  maxRestS: number;
  unslept: number;
}

export function homeReadout(
  home: HomeSiteOf,
  waker: Waker,
  seed: number,
  runs: number,
  values: MidnightValues = MIDNIGHT,
): HomeReadout {
  const all = Array.from({ length: runs }, (_, i) => runHome(home, waker, seed, i, values));
  const lost = all.map((r) => r.lost).sort((a, b) => a - b);
  const rest = all.map((r) => r.restMs / 1000).sort((a, b) => a - b);
  return {
    runs,
    bitten: all.filter((r) => r.bites > 0).length,
    medianLost: quantile(lost, 0.5),
    maxLost: lost[runs - 1],
    deaths: all.filter((r) => r.died > 0).length / runs,
    medianRestS: quantile(rest, 0.5),
    maxRestS: rest[runs - 1],
    unslept: all.filter((r) => !r.slept).length,
  };
}
