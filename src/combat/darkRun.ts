// The dark-run simulator (Trial 1d): a player goes from light to light through a real dark place; bites counted.
import { createPlayerRecord, type PlayerRecord } from '../actions/playerRecord';
import { LocalSession, SOLO_PLAYER } from '../actions/Session';
import { CreatureState, type PlayerPoint } from '../creatures/brain';
import { CampPlanner, campPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import { type CreatureWorld, creatureWorldOf } from '../creatures/creaturePhysics';
import { boxGap } from '../enemies/hostile';
import { isDay, safeLight } from '../enemies/safeLight';
import {
  CHUNK_SIZE,
  CREATURE_TICK_STEPS,
  INVENTORY_SLOTS,
  MURKLING_BITE,
  SIM_DT,
} from '../game/config';
import { meleeOf } from '../hunting/attack';
import { MovementWorld, type MoveInput, NO_INPUT, stepPlayer } from '../player/physics';
import { createPlayer } from '../player/player';
import { layoutOf } from '../story/baseLayout';
import { darkAreasOf } from '../story/dark';
import type { Story } from '../story/story';
import { KIT_DARK } from '../story/testStories';
import { deriveSeed, mulberry32 } from '../util/rng';
import { World } from '../world/World';
import { quantile } from './duel';

export type Gait = 'walk' | 'sprint';

/** One kind of crossing: how many dark steps, how fast, with what in the hand. */
export interface DarkSpec {
  /** Dark steps between two lights of the dark hall. */
  readonly steps: 4 | 7 | 9;
  readonly gait: Gait;
  /** The held item, which strikes whatever comes in reach; null: only running. */
  readonly weapon: number | null;
}

/** Trial 1e: a crossing of a site's stretch `index`, there and back. */
export interface StretchSpec extends Omit<DarkSpec, 'steps'> {
  readonly site: DarkSite;
  readonly index: number;
  /**
   * Trial 1g: the first way: only there, and the light at its end is a cup still dark, whose
   * torch goes in from this many blocks away; absent: both ends are lit.
   */
  readonly lightsFrom?: number;
}

export interface DarkResult {
  bites: number;
  lost: number;
  kills: number;
  /** Bites that reached the player while it stood in safe light (AC4.3: none). */
  safeBites: number;
  /** Dark cells the player's feet crossed. */
  dark: number;
}

/** A dark place ready for runs: its story and world, lit, and the views on it. */
export interface DarkSite {
  story: Story;
  world: World;
  view: CreatureWorld;
  /** Time of day of its runs. */
  time: number;
  /** The feet cell of each light, in order; two that follow each other lie on one line. */
  lights: readonly (readonly [number, number, number])[];
}

/** A fresh dark hall: every chunk around it, lit. */
export function darkSite(): DarkSite {
  const story = KIT_DARK;
  const layout = layoutOf(story);
  const world = new World(story.seed, { version: 5, story: story.id, base: story.base });
  const box = layout.placed[0].box;
  const cx0 = Math.floor(box.from[0] / CHUNK_SIZE);
  const cx1 = Math.floor(box.to[0] / CHUNK_SIZE);
  const cz0 = Math.floor(box.from[2] / CHUNK_SIZE);
  const cz1 = Math.floor(box.to[2] / CHUNK_SIZE);
  for (let cz = cz0 - 2; cz <= cz1 + 2; cz++) {
    for (let cx = cx0 - 2; cx <= cx1 + 2; cx++) world.generate(cx, cz);
  }
  for (let cz = cz0 - 1; cz <= cz1 + 1; cz++) {
    for (let cx = cx0 - 1; cx <= cx1 + 1; cx++) world.light(cx, cz);
  }
  const lights = [1, 2, 3, 4].map((n) => {
    const m = layout.markers.get(`dark.light-${n}`);
    if (!m) throw new Error('the dark hall lost a light');
    return m.from;
  });
  return { story, world, view: creatureWorldOf(world), time: story.time, lights };
}

/** A sim of the site's Murklings only. */
export function darkSim(site: DarkSite): CreatureSim {
  const natural = campPlanner(site.story.seed, site.world.gen);
  const sim = new CreatureSim(new CampPlanner(natural.terrain, natural.spawn, undefined, false));
  sim.setTime(site.time);
  sim.setDarkAreas(darkAreasOf(site.story));
  return sim;
}

let shared: DarkSite | null = null;

/** The lights a run of so many dark steps lies between. */
const FROM_LIGHT = { 4: 0, 7: 1, 9: 2 } as const;
/** Longest wait at the light before the run and longest run (ms). */
const WAIT_MS = 1500;
const RUN_LIMIT_MS = 20_000;

/** The dark hall's stretch with so many dark steps. */
function hallSpec({ steps, gait, weapon }: DarkSpec): StretchSpec {
  return { site: (shared ??= darkSite()), index: FROM_LIGHT[steps], gait, weapon };
}

/** Runs crossing `index` of a spec with a seed; deterministic. */
export function runStretch(spec: StretchSpec, seed: number, index: number): DarkResult {
  const { site, index: first } = spec;
  const rng = mulberry32(deriveSeed(seed, index + 1));
  const sim = darkSim(site);
  // There and back are both played; the start inside the light and the wait vary.
  const back = rng() < 0.5 && spec.lightsFrom === undefined;
  const from = site.lights[back ? first + 1 : first];
  const to = site.lights[back ? first : first + 1];
  // Along x, or (Trial 1e) along z; `ahead` is the player's place on that line.
  const alongX = to[0] !== from[0];
  const start = rng();
  const p = createPlayer(
    from[0] + (alongX ? start : 0.5),
    from[1],
    from[2] + (alongX ? 0.5 : start),
  );
  p.onGround = true;
  p.yaw = alongX ? (to[0] > from[0] ? -Math.PI / 2 : Math.PI / 2) : to[2] > from[2] ? Math.PI : 0;
  const ahead = (): number => (alongX ? p.x : p.z);
  const goal = (alongX ? to[0] : to[2]) + 0.5;
  const waitMs = 700 + rng() * WAIT_MS;
  let steps = 0;
  const nowMs = (): number => (steps * 1000) / 60;
  const slots: PlayerRecord['slots'][number][] = new Array<null>(INVENTORY_SLOTS).fill(null);
  if (spec.weapon !== null) slots[0] = { item: spec.weapon, count: 1 };
  const out: DarkResult = { bites: 0, lost: 0, kills: 0, safeBites: 0, dark: 0 };
  const session = new LocalSession(
    {
      world: { getBlock: (x, y, z) => site.world.getBlock(x, y, z), setBlock: () => false },
      mode: 'gathering',
      pose: () => ({ x: p.x, y: p.y, z: p.z }),
      nowMs,
      creatures: () => sim,
    },
    { ...createPlayerRecord('gathering'), slots, selectedSlot: 0 },
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: (_a, r) => {
        if (r.ok && r.creature?.killed) out.kills++;
      },
    },
  );
  const movement = new MovementWorld(site.world);
  const players: PlayerPoint[] = [{ x: p.x, y: p.y, z: p.z, id: SOLO_PLAYER, target: true }];
  const input: MoveInput = { ...NO_INPUT, forward: 1, sprint: spec.gait === 'sprint' };
  const day = isDay(site.time);
  const inSafeLight = (): boolean =>
    safeLight(
      site.world.getLight(Math.floor(p.x), Math.floor(p.y + 1e-6), Math.floor(p.z)) ?? 0,
      day,
    );
  const reach = meleeOf(spec.weapon).reach;
  const near = spec.lightsFrom ?? 0.5;
  let cell = NaN;
  let arrivedMs = -1;
  while (nowMs() < waitMs + RUN_LIMIT_MS) {
    steps++;
    const now = nowMs();
    session.noteTime(now);
    if (steps % CREATURE_TICK_STEPS === 0) {
      players[0].x = p.x;
      players[0].y = p.y;
      players[0].z = p.z;
      sim.step(now, players, site.view);
      out.bites += sim.strikes.count;
      if (sim.strikes.count > 0 && inSafeLight()) out.safeBites += sim.strikes.count;
    }
    if (now < waitMs) continue;
    if (spec.weapon !== null && now >= session.vitals.hitReadyMs) {
      for (let i = 0; i < sim.count; i++) {
        const c = sim.creatures[i];
        if (c.state === CreatureState.DYING || boxGap(c, p.x, p.z) > reach - 0.5) continue;
        session.submit({ kind: 'hit', creature: c.id });
        break;
      }
    }
    // It stays in the next light a moment: a late bite would show.
    if (Math.abs(goal - ahead()) < near) {
      if (arrivedMs < 0) arrivedMs = now;
      if (now - arrivedMs > 1000 || spec.lightsFrom !== undefined) break;
      continue;
    }
    stepPlayer(p, input, movement, SIM_DT);
    if (Math.floor(ahead()) !== cell) {
      cell = Math.floor(ahead());
      if (!inSafeLight()) out.dark++;
    }
  }
  out.lost = out.bites * MURKLING_BITE;
  return out;
}

export interface DarkReadout {
  runs: number;
  medianDark: number;
  medianLost: number;
  /** Story 3 A6: to compare with a hall played in one piece. */
  meanLost: number;
  p90Lost: number;
  maxLost: number;
  minLost: number;
  kills: number;
  safeBites: number;
}

/** The readout of `runs` crossings of a stretch. */
export function stretchReadout(spec: StretchSpec, seed: number, runs: number): DarkReadout {
  return readoutOf(Array.from({ length: runs }, (_, i) => runStretch(spec, seed, i)));
}

/** The readout of `runs` crossings of the dark hall. */
export function darkReadout(spec: DarkSpec, seed: number, runs: number): DarkReadout {
  const results = Array.from({ length: runs }, (_, i) => runStretch(hallSpec(spec), seed, i));
  for (const r of results) {
    if (r.dark !== spec.steps) throw new Error(`the run has ${r.dark} dark steps`);
  }
  return readoutOf(results);
}

function readoutOf(results: readonly DarkResult[]): DarkReadout {
  const runs = results.length;
  const lost = results.map((r) => r.lost).sort((a, b) => a - b);
  return {
    runs,
    medianDark: quantile(
      results.map((r) => r.dark).sort((a, b) => a - b),
      0.5,
    ),
    medianLost: quantile(lost, 0.5),
    meanLost: lost.reduce((n, l) => n + l, 0) / runs,
    p90Lost: quantile(lost, 0.9),
    maxLost: lost[lost.length - 1],
    minLost: lost[0],
    kills: results.reduce((n, r) => n + r.kills, 0) / runs,
    safeBites: results.reduce((n, r) => n + r.safeBites, 0),
  };
}
