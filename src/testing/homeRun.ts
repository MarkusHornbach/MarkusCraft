// Test helper: players who sleep at home, wake at midnight and bring the bowl a log (Story 3 H4; H11: also at Lowfire).
import { createPlayerRecord } from '../actions/playerRecord';
import { sessionStoryOf } from '../actions/storyRunner';
import { quantile } from '../combat/duel';
import type { PlayerPoint } from '../creatures/brain';
import { safeLight } from '../enemies/safeLight';
import { MIDNIGHT_TIME, SLEEP_DARK_STEPS } from '../game/config';
import type { DarkNear } from '../health/rest';
import { breakTimeMs } from '../items/hardness';
import { Item } from '../items/items';
import { MIDNIGHT, type MidnightValues } from '../story/midnight';
import { deriveSeed, mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import type { World } from '../world/World';
import { type HomeGround, type HomeSite, KIT_GROUND } from './homeGround';
import { NIGHT, simOf } from './homeNights';
import { homeStage, near } from './homeStage';
import type { Cell } from './homeSite';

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

/** Longest run (ms): then it counts as this long. */
const LIMIT_MS = 240_000;
const SLOW_MS = 15_000;

export interface HomeSiteOf {
  readonly ground: HomeGround;
  readonly site: HomeSite;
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
export const restAllowed = (ground: HomeGround, site: HomeSite): boolean =>
  darkNearBowl(ground, site) === false;

/** What keeps a sleeper from a rest at the bowl: nothing, a place, or one not known. */
export function darkNearBowl(ground: HomeGround, site: HomeSite): DarkNear {
  const [x, y, z] = ground.bowl;
  const sim = simOf(site.world, NIGHT, ground.dark);
  const p: PlayerPoint = { x: x + 1.5, y, z: z + 0.5, id: 1, target: true };
  for (let i = 0; i < 60; i++) sim.tick([p], site.view);
  return sim.darkPlaceNear(x, y, z, SLEEP_DARK_STEPS);
}

/** Where a torch stands in a column so far from the bowl. */
export const torchCell = (
  ground: HomeGround,
  world: World,
  [dx, dz]: readonly [number, number],
): Cell => [ground.bowl[0] + dx, ground.floor(world, dx, dz), ground.bowl[2] + dz];

/** The home built, or null where nobody could sleep in it (`four` tries every square). */
export function buildHome(kind: HomeKind, ground: HomeGround = KIT_GROUND): HomeSiteOf | null {
  const site = ground.site();
  const { world } = site;
  const set = (cells: readonly Cell[], id: number): void => {
    for (const [x, y, z] of cells) world.setBlock(x, y, z, id);
  };
  const allowed = (): boolean => restAllowed(ground, site);
  const built = (torches: readonly Cell[], gone: Cell | null, wall = false): HomeSiteOf => ({
    ...{ ground, site, torches, gone, wall },
  });
  if (kind === 'wall') {
    ground.wall(world);
    return allowed() ? built([], null, true) : null;
  }
  if (kind === 'four') {
    // Every square round the bowl, upright or turned.
    for (let a = 4; a <= 10; a++)
      for (let b = 0; b <= a; b++) {
        const cells = (
          [
            [a, b],
            [-b, a],
            [-a, -b],
            [b, -a],
          ] as const
        )
          .map((at) => torchCell(ground, world, at))
          .filter(([x, y, z]) => world.getBlock(x, y, z) === Block.AIR);
        if (cells.length < 4) continue;
        set(cells, Block.TORCH);
        if (allowed()) return built(cells, null);
        set(cells, Block.AIR);
      }
    return null;
  }
  let torches = ground.ring.map((at) => torchCell(ground, world, at));
  set(torches, Block.TORCH);
  if (!allowed()) return null;
  if (kind === 'ring') return built(torches, null);
  for (const cell of torches.slice()) {
    set([cell], Block.AIR);
    if (allowed()) torches = torches.filter((c) => c !== cell);
    else set([cell], Block.TORCH);
  }
  return built(torches, kind === 'gap' ? torches[0] : null);
}

/** One evening, midnight and the rest after it; deterministic, the world is left as it was. */
export function runHome(
  home: HomeSiteOf,
  waker: Waker,
  seed: number,
  index: number,
  values: MidnightValues = MIDNIGHT,
): HomeRunResult {
  const { ground, site } = home;
  const { world } = site;
  const [BX, BY, BZ] = ground.bowl;
  const LOG = ground.log;
  const rng = mulberry32(deriveSeed(seed, index + 1));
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
  const slots = createPlayerRecord('gathering').slots.slice();
  slots[0] = { item: Item.STONE_SWORD, count: 1 };
  if (waker !== 'unprepared') slots[1] = { item: Block.LOG, count: 1 };
  let wokeMs = -1;
  const out: HomeRunResult = { bites: 0, lost: 0, died: 0, restMs: LIMIT_MS, slept: false };
  const stage = homeStage({
    ...{ ground, site, slots, time: 0.6, dark: ground.dark },
    stand: [BX + sx, BY, BZ + sz],
    story: { ...sessionStoryOf(ground.story, ground.flags), midnight: values },
    onWake: (now) => {
      if (wokeMs < 0) wokeMs = now;
      else {
        out.slept = true;
        out.restMs = now - wokeMs;
      }
    },
    goesOn: (now) => !out.slept && now - Math.max(0, wokeMs) < LIMIT_MS,
  });
  const { session, nowMs, wait, go, harm } = stage;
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
  if (wokeMs < 0 || stage.time() !== MIDNIGHT_TIME) throw new Error('no midnight');
  if (home.gone) change(...home.gone, Block.AIR);
  // Without a log it thinks longer: what lies in the bag, where is a tree?
  const think = waker === 'unprepared' ? 4000 + rng() * 8000 : 2000 + rng() * 3000;
  wait(waker === 'slow' ? SLOW_MS : think);

  if (waker === 'unprepared') {
    // A gate in the wall: opened on the way out, closed again after the way back.
    const gate: Cell[] = home.wall ? [...ground.gate(world)] : [];
    if (gate.length > 0) go(near([gate[0][0] - 1, gate[0][1], gate[0][2]], 1.5));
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
      if (cold() && harm.died === 0) {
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
  return Object.assign(out, harm);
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
