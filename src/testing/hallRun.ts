// Test helper: one player crosses the plain hall in one piece, with the real session, creatures and physics (Story 3 A6).
import { createPlayerRecord, type PlayerRecord } from '../actions/playerRecord';
import { LocalSession, SOLO_PLAYER } from '../actions/Session';
import { sessionStoryOf } from '../actions/storyRunner';
import { type DarkSite, darkSim, darkSite } from '../combat/darkRun';
import type { PlayerPoint } from '../creatures/brain';
import { isDay, safeLight } from '../enemies/safeLight';
import {
  CREATURE_TICK_STEPS,
  DEATH_OVERLAY_MS,
  INVENTORY_SLOTS,
  MURKLING_BITE,
  WALK_SPEED,
} from '../game/config';
import { campfireStand } from '../health/respawn';
import { Item } from '../items/items';
import { LEVELS } from '../progress/tables';
import { layoutOf } from '../story/baseLayout';
import { darkAreasOf } from '../story/dark';
import { rehearse } from '../story/story';
import type { HallRow } from '../story/story3/half2/hall';
import type { Half2Values } from '../story/story3/half2/values';
import { deriveSeed, mulberry32 } from '../util/rng';
import { Block } from '../world/blocks';
import {
  Died,
  HALL_HABITS,
  HANDLE_MS,
  HallBody,
  type HallHabits,
  type HallPlayerId,
  type Plan,
  SLOT,
  type Stock,
} from './hallBody';
import { delveSite } from './delveSite';
import { realHall } from './hallSite';
import {
  type Cell,
  type Gallery,
  type HallSite,
  NICHE_SHIFTS,
  type PlainHall,
  type RowId,
  type HallPath,
  plainGallery,
  plainHall,
} from './plainHall';

/** After so many deaths a player gives up. */
export const HALL_DEATHS_MAX = 5;
/** The keepers' side stair from the fire room to the rest room, not built here: its length (blocks). */
const STAIR_BLOCKS = 45;
const STAIR_MS = (1000 * STAIR_BLOCKS) / WALK_SPEED;
/** More than anybody needs in all tries: how many are used is measured. */
const TORCHES = 64;

/** Full health in the hall (level 7) and in the gallery (level 5). */
export const HALL_HEALTH = 32;
export const GALLERY_HEALTH = 28;
const HALL_XP = LEVELS[6];
const GALLERY_XP = LEVELS[4];
/** Setting up a furnace and forging in the ore hall (ms). */
const FORGE_MS = 60_000;

export interface HallStart {
  readonly health: number;
  /** Pieces of cooked meat. */
  readonly food: number;
  readonly heartwood: number;
}

export interface HallResult {
  readonly through: boolean;
  /** Deaths in the first half, and in the second with its door. */
  readonly deaths: readonly [number, number];
  /** At the first arrival in the rest room, after eating there; null: never. */
  readonly rest: Stock | null;
  /** Behind the door. */
  readonly end: Stock | null;
  readonly eaten: number;
  readonly burned: number;
  /** Torches that stay behind in the cups or went out. */
  readonly torches: number;
  readonly seconds: number;
  /** Health lost to bites in each half, and from the last cup through the door. */
  readonly lost: readonly [number, number, number];
  /** Bites that landed in safe light (none should). */
  readonly safeBites: number;
}

export function recordOf(
  site: HallSite,
  start: HallStart,
  weapon: number | null,
  xp = HALL_XP,
): PlayerRecord {
  const slots: PlayerRecord['slots'][number][] = new Array<null>(INVENTORY_SLOTS).fill(null);
  if (weapon !== null) slots[SLOT.sword] = { item: weapon, count: 1 };
  if (start.food > 0) slots[SLOT.food] = { item: Item.COOKED_MEAT, count: start.food };
  slots[SLOT.torch] = { item: Block.TORCH, count: TORCHES };
  if (start.heartwood > 0) slots[SLOT.wood] = { item: Item.HEARTWOOD, count: start.heartwood };
  return {
    ...createPlayerRecord('gathering'),
    ...{ slots, xp, health: start.health, respawn: site.bowl, selectedSlot: SLOT.sword },
  };
}

/** Puts a site's cups and chests back as they were made; the door follows its flags. */
export function putBack(site: HallSite): void {
  for (const [name, { from }] of site.layout.markers) {
    const [x, y, z] = from;
    if (name.startsWith('hall.moss')) site.world.setState(x, y, z, null);
    const cup = name === 'hall.last' || name.startsWith('hall.cup-');
    if (cup && site.world.getBlock(x, y, z) !== Block.AIR) site.world.setBlock(x, y, z, Block.AIR);
  }
}

/** Takes the torches out of a way's cups. */
function coldCups({ world, path }: Gallery): void {
  for (const { cup, cell } of path.lights)
    if (cup && world.getBlock(...cell) !== Block.AIR) world.setBlock(...cell, Block.AIR);
}

/** Where the fire room's bowl lets a player stand. */
export function atFire(site: HallSite): { x: number; y: number; z: number } {
  const stand = campfireStand(site.bowl, site.world);
  if (!stand) throw new Error('nowhere to wake');
  return stand;
}

/** The parts of the way through a hall, told as they begin: the halves, the door, behind it. */
export type HallPart = 0 | 1 | 2 | 3;

/** The plan of the way through the hall, from the fire room or (`from` 1) up the side stair. */
export function* hallPlan(
  body: HallBody,
  hall: PlainHall,
  from: 0 | 1,
  again: boolean,
  enter: (part: HallPart) => void,
): Plan {
  const [first, second] = hall.paths;
  yield* body.wait(HANDLE_MS * (0.5 + body.rng()));
  yield* body.burn(again);
  yield* body.eat();
  if (from === 0) {
    yield* body.run([first.cells[0]]);
    yield* body.row(first);
    enter(1);
    // The lever: from now on the side stair is open, to the fire and back.
    yield* body.wait(HANDLE_MS);
    if (body.wouldBurn(false)) {
      yield* body.wait(STAIR_MS);
      const { x, y, z } = atFire(hall);
      body.standAt(x, y, z);
      yield* body.burn(false);
      yield* upTheStair(body, first);
    }
  } else {
    yield* upTheStair(body, first);
  }
  // Through the lit room to the first light of the second row.
  yield* body.run(hall.rest);
  yield* body.island();
  yield* body.row(second);
  enter(2);
  // As built the Hall ends at the last cup, until it has its door (B5b).
  if (hall.end.length === 0) {
    enter(3);
    return;
  }
  yield* body.takeTorch(second.lights[second.lights.length - 1].cell);
  yield* body.run(hall.end.slice(1));
  enter(3);
}

function* upTheStair(body: HallBody, first: HallPath): Plan {
  yield* body.wait(STAIR_MS);
  const [x, y, z] = first.cells[first.cells.length - 1];
  body.standAt(x + 0.5, y, z + 0.5);
}

interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

/** A player alone in a site: its session, the creatures and the clock. */
function solo(
  site: HallSite,
  record: PlayerRecord,
  habits: HallHabits,
  rng: () => number,
  at?: Cell,
) {
  const { world, view, story } = site;
  const sim = darkSim({ story, world, view, time: story.time, lights: [] });
  let steps = 0;
  const nowMs = (): number => (steps * 1000) / 60;
  const pose = (): Pose => ({ x: body.p.x, y: body.p.y, z: body.p.z, yaw: body.p.yaw, pitch: 0 });
  const refused: string[] = [];
  const session: LocalSession = new LocalSession(
    { world, mode: 'gathering', pose, nowMs, creatures: () => sim, time: () => story.time },
    record,
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: (a, r) => {
        // A blow at one that is just out of reach or dying is no mistake of the plan's.
        const fine = r.ok || a.kind === 'hit' || (a.kind === 'break' && r.reason === 'early');
        if (!fine) refused.push(`${JSON.stringify(a)} ${r.reason} at ${nowMs()}`);
      },
    },
    undefined,
    undefined,
    { ...sessionStoryOf(story), ...(site.triggers ? { triggers: site.triggers } : {}) },
  );
  const body: HallBody = new HallBody(
    site,
    {
      record: () => session.record,
      hitReadyMs: () => session.vitals.hitReadyMs,
      submit: (a) => session.submit(a),
      nowMs,
    },
    habits,
    rng,
    at ? { x: at[0] + 0.5, y: at[1], z: at[2] + 0.5 } : atFire(site),
  );
  const day = isDay(story.time);
  const inLight = (): boolean => {
    const { x, y, z } = body.p;
    return safeLight(world.getLight(Math.floor(x), Math.floor(y + 1e-6), Math.floor(z)) ?? 0, day);
  };
  const point: PlayerPoint = { x: 0, y: 0, z: 0, id: SOLO_PLAYER, target: true };
  const count = { safeBites: 0, dark: 0 };
  let cell = NaN;
  const tick = (): void => {
    steps++;
    const now = nowMs();
    session.noteTime(now);
    const at = Math.floor(body.p.x) * 1000 + Math.floor(body.p.z);
    if (at !== cell && !inLight()) count.dark++;
    cell = at;
    if (steps % CREATURE_TICK_STEPS !== 0) return;
    session.noteStory({ feet: body.p, time: story.time, dead: body.dead });
    if (story.dark?.some((d) => d.when))
      sim.setDarkAreas(darkAreasOf(story, session.conditionContext()));
    Object.assign(point, { x: body.p.x, y: body.p.y, z: body.p.z, target: !body.dead });
    sim.step(now, [point], view);
    for (let i = 0; i < sim.strikes.count; i++) {
      body.bites++;
      if (inLight()) count.safeBites++;
      if (session.damage({ cause: 'creature', amount: sim.strikes.items[i].damage }))
        body.dead = true;
    }
  };
  /** Plays a plan to its end; false: the player died. */
  const play = (plan: Plan): boolean => {
    for (;;) {
      try {
        if (plan.next().done) break;
      } catch (e) {
        if (e instanceof Died) return false;
        throw e;
      }
      body.strike(sim);
      body.move();
      tick();
    }
    if (refused.length > 0)
      throw new Error(`${story.id}: ${refused.length} refused, ${refused[0]}`);
    return true;
  };
  /** Lies dead for its time and wakes at the bowl. */
  const wakeUp = (): void => {
    for (const end = nowMs() + DEATH_OVERLAY_MS; nowMs() < end;) tick();
    const { x, y, z } = atFire(site);
    body.dead = false;
    body.standAt(x, y, z);
    body.select(SLOT.sword);
  };
  return { session, body, play, wakeUp, nowMs, count };
}

const rngOf = (seed: number, index: number): (() => number) =>
  mulberry32(deriveSeed(seed, index + 1));

export interface HallSpec {
  readonly rows: readonly [RowId, RowId];
  readonly player: HallPlayerId;
  readonly start: HallStart;
}

/** One player from the fire room through the door, with every death on the way; deterministic. */
export function runHall(spec: HallSpec, seed: number, index: number): HallResult {
  const hall = plainHall(...spec.rows, index % NICHE_SHIFTS.length);
  putBack(hall);
  return crossHall(hall, 'door.passed', spec, seed, index);
}

export interface RealSpec extends Omit<HallSpec, 'rows'> {
  readonly rows: readonly [HallRow, HallRow];
}
/** The same in the Hall as it is built in `story-3-full`, to its last cup. */
export function runRealHall(
  spec: RealSpec,
  seed: number,
  index: number,
  values?: Half2Values,
): HallResult {
  const hall = realHall(spec.rows, values);
  return crossHall(hall, hall.goal, spec, seed, index);
}

function crossHall(
  hall: PlainHall,
  goal: string,
  spec: Omit<HallSpec, 'rows'>,
  seed: number,
  index: number,
): HallResult {
  const record = recordOf(hall, spec.start, Item.IRON_SWORD);
  const { session, body, play, wakeUp, nowMs, count } = solo(
    hall,
    record,
    HALL_HABITS[spec.player],
    rngOf(seed, index),
    hall.begins?.[index % hall.begins.length],
  );
  const deaths: [number, number] = [0, 0];
  const lost: [number, number, number] = [0, 0, 0];
  let rest: Stock | null = null;
  let end: Stock | null = null;
  let part = 0 as HallPart;
  let bites = 0;
  const enter = (next: HallPart): void => {
    if (part !== 3) lost[part] += (body.bites - bites) * MURKLING_BITE;
    bites = body.bites;
    if (next === 1) rest ??= body.stock;
    if (next === 3) end = body.stock;
    part = next;
  };
  for (let died = 0; end === null && died < HALL_DEATHS_MAX;) {
    const from = part === 0 ? 0 : 1;
    if (play(hallPlan(body, hall, from, died > 0, enter))) break;
    died++;
    deaths[from === 0 && part === 0 ? 0 : 1]++;
    if (part === 0) enter(0);
    else enter(1);
    wakeUp();
  }
  if (end !== null && !session.flags.has(goal)) throw new Error('not where the way ends');
  return {
    ...{ through: end !== null, deaths, rest, end, lost },
    ...{ eaten: body.eaten, burned: body.burned, torches: body.torches },
    ...{ seconds: nowMs() / 1000, safeBites: count.safeBites },
  };
}

export interface GalleryResult {
  /** Deaths on the way in, and whether it died on the way out. */
  readonly deathsIn: number;
  readonly diedOut: boolean;
  readonly arrived: boolean;
  /** In the ore hall after the first way in that got there, and at the mouth again. */
  readonly inside: Stock | null;
  readonly end: Stock | null;
  readonly lost: readonly [number, number];
  readonly eaten: number;
}

/**
 * The Long Gallery: in with the stone sword, a while in the ore hall, out with the iron one. In the
 * plain one, or (`real`) as it is built in `story-3-full`, from a fire at the shaft's foot.
 */
export function runGallery(
  player: HallPlayerId,
  start: HallStart,
  seed: number,
  index: number,
  real = false,
): GalleryResult {
  const site: Gallery = real ? delveSite() : plainGallery(index % NICHE_SHIFTS.length);
  const { path } = site;
  if (real) coldCups(site);
  else putBack(site);
  const back = reversed(path);
  const record = recordOf(site, start, Item.STONE_SWORD, GALLERY_XP);
  const { session, body, play, wakeUp } = solo(
    site,
    record,
    HALL_HABITS[player],
    rngOf(seed, index),
  );
  function* wayIn(again: boolean): Plan {
    yield* body.wait(HANDLE_MS * (0.5 + body.rng()));
    yield* body.burn(again);
    yield* body.eat();
    yield* body.run(site.toRow ?? [path.cells[0]]);
    yield* body.row(path);
  }
  let deathsIn = 0;
  let arrived = false;
  while (!arrived && deathsIn < HALL_DEATHS_MAX) {
    arrived = play(wayIn(deathsIn > 0));
    if (arrived) break;
    deathsIn++;
    wakeUp();
  }
  const inside = arrived ? body.stock : null;
  const bitesIn = body.bites;
  let end: Stock | null = null;
  if (arrived) {
    play(body.wait(FORGE_MS));
    const slots = session.record.slots.map((s, i) =>
      i === SLOT.sword ? { item: Item.IRON_SWORD, count: 1 } : s,
    );
    session.replaceRecord({ ...session.record, slots });
    if (play(body.row(back))) end = body.stock;
  }
  return {
    ...{ deathsIn, arrived, inside, end, eaten: body.eaten },
    diedOut: arrived && end === null,
    lost: [bitesIn * MURKLING_BITE, (body.bites - bitesIn) * MURKLING_BITE],
  };
}

function reversed(path: HallPath): HallPath {
  const last = path.cells.length - 1;
  return {
    cells: [...path.cells].reverse(),
    lights: [...path.lights].reverse().map((l) => ({ ...l, at: last - l.at })),
  };
}

/** The row whose first run has so many dark steps. */
const ROW_OF = {
  4: 'aisle 4 × 4',
  6: 'aisle 3 × 6',
  7: 'middle 2 × 7',
  9: 'middle 2 × 9',
} as const;

export interface Crossing {
  readonly steps: keyof typeof ROW_OF;
  readonly weapon: number | null;
  /**
   * `there` as the hall is played, the torch goes in on arrival; `lit`: with both ends burning, there
   * or back by chance, as `scripts/darkRun.ts` measures it.
   */
  readonly way: 'there' | 'lit';
  /** Trial 1d's dark hall instead of the plain one. */
  readonly old?: true;
}

/** Trial 1d's dark hall, lit, and its run of so many steps. */
let darkHall: DarkSite | null = null;
const OLD_LIGHT = { 4: 0, 7: 1, 9: 2 } as const;

function oldStretch(steps: keyof typeof OLD_LIGHT): { site: HallSite; first: HallPath } {
  const { story, world, view, lights } = (darkHall ??= darkSite());
  rehearse(story);
  const [a, b] = lights.slice(OLD_LIGHT[steps]);
  const cells = Array.from({ length: b[0] - a[0] + 1 }, (_, i) => [a[0] + i, a[1], a[2]] as const);
  // Its torches always burn.
  const ends = [a, b].map((cell) => ({ at: cell[0] - a[0], cell, cup: false }));
  return {
    site: { story, world, view, layout: layoutOf(story), bowl: a },
    first: { cells, lights: ends },
  };
}

function plainStretch(
  steps: keyof typeof ROW_OF,
  variant: number,
): { site: HallSite; first: HallPath } {
  const site = plainHall(ROW_OF[steps], ROW_OF[steps], variant);
  putBack(site);
  const [{ cells, lights }] = site.paths;
  return {
    site,
    first: { cells: cells.slice(0, lights[1].at + 1), lights: lights.slice(0, 2) },
  };
}

/** One run between the first two lights of a row, by the player of the whole hall. */
export function runCrossing(
  { steps, weapon, way, old }: Crossing,
  seed: number,
  index: number,
): { lost: number; dark: number; back: boolean } {
  const { site, first } =
    old && steps !== 6 ? oldStretch(steps) : plainStretch(steps, index % NICHE_SHIFTS.length);
  if (way === 'lit' && !old) site.world.setBlock(...first.lights[1].cell, Block.TORCH);
  const rng = rngOf(seed, index);
  const back = rng() < 0.5 && way === 'lit';
  const path = back ? reversed(first) : first;
  const record = recordOf(site, { health: HALL_HEALTH, food: 0, heartwood: 0 }, weapon);
  // On the middle line, as the old simulator's player.
  const habits = {
    ...HALL_HABITS[weapon === null ? 'runs' : 'careful'],
    waitS: [1, 1] as const,
    sway: 0,
  };
  const { body, play, count } = solo(site, record, habits, rng, first.cells[0]);
  const [[x, y, z], [nx, , nz]] = path.cells;
  const start = rng() - 0.5;
  body.standAt(x + 0.5 + start * Math.abs(nx - x), y, z + 0.5 + start * Math.abs(nz - z));
  function* across(): Plan {
    yield* body.wait(700 + 1500 * rng());
    yield* body.row(path);
  }
  play(across());
  return { lost: body.bites * MURKLING_BITE, dark: count.dark, back };
}
