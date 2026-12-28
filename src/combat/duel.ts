// The duel simulator (Balance 1): the real pure core (sim, physics, action layer) against a policy player.
import { type ActionResult } from '../actions/apply';
import { createPlayerRecord, type ItemStack, type PlayerRecord } from '../actions/playerRecord';
import { LocalSession, SOLO_PLAYER } from '../actions/Session';
import { CreatureState, type PlayerPoint } from '../creatures/brain';
import { CampPlanner, campPlanner } from '../creatures/camps';
import { CreatureSim } from '../creatures/CreatureSim';
import type { CreatureWorld } from '../creatures/creaturePhysics';
import { SpeciesId } from '../creatures/species';
import { isFighting } from '../enemies/hostile';
import { fightStats } from '../guards/stats';
import {
  BOT_RETREAT_BELOW,
  CREATURE_TICK_STEPS,
  DUEL_TIMEOUT_MS,
  EAT_MS,
  HEALTH_MAX,
  PLAYER_EYE_HEIGHT,
  SIM_DT,
  INVENTORY_SLOTS,
} from '../game/config';
import { meleeOf } from '../hunting/attack';
import { Item } from '../items/items';
import { BLOCK_SOLID } from '../world/blocks';
import { MovementWorld, NO_INPUT, type MoveInput, stepPlayer } from '../player/physics';
import { createPlayer, type PlayerState } from '../player/player';
import { chamberSetup, guardCampsNear, stairCells } from '../testing/guardWorlds';
import { deriveSeed, mulberry32 } from '../util/rng';
import type { WorldGen } from '../world/generation/worldOptions';
import type { World } from '../world/World';
import { type CreatureGround, feetInGround } from '../creatures/ground';
import type { SessionStory } from '../actions/storyRunner';
import { maxHealthOf } from '../health/maxHealth';
import { LEVELS } from '../progress/tables';
import type { StoryRules } from '../story/rules';
import { ARENA_G, arenaWorld } from './arenaWorld';
import { isCovered, stepRound } from './sight';
import { type DuelPlace, yardSite } from './yardWorld';
import {
  type FightMemory,
  type FightMove,
  type FightStyle,
  type FoeView,
  decide,
  freshMemory,
} from './policy';

/** One kind of duel (a row of the band table without its band). */
export interface DuelSpec {
  /** `snarl`: a Snarlstump camp on the arena; `crag`: a Cragkeeper in a real chamber. */
  foe: 'snarl' | 'crag';
  tier: 1 | 2;
  /** Creatures of the camp: a number, or `camp` (2 or 3, half each, seeded). */
  count: number | 'camp';
  /** The held item (null: the hand). */
  weapon: number | null;
  style: FightStyle['kind'];
  /** Cooked meat on the bar (food is eaten only by a style that may eat). */
  food: number;
  /**
   * Trial 1b: `yard`: the real Count Yard of Story 3 with its closed ground, which the player
   * does not leave; absent: the open arena (snarl) or a chamber (crag).
   */
  site?: DuelPlace;
  /** Trial 1b: the player's health at the start (absent: `HEALTH_MAX`). */
  health?: number;
  /** Trial 1b: the story rules of the fight, on the yard only (absent: the adventure's). */
  rules?: StoryRules;
  /**
   * Trial 1g: a sharper player: its reaction (drawn per duel) and how much later at most it
   * notices a new state (ms; absent: the seeded 250 to 450 and `NOTICE_SPREAD_MS`).
   */
  sharp?: { readonly reactionMs: readonly [number, number]; readonly noticeMs: number };
}

/** What one duel measured. */
export interface DuelResult {
  won: boolean;
  died: boolean;
  timedOut: boolean;
  foes: number;
  /** From the first aggro to the last kill (or the end), ms. */
  fightMs: number;
  /** The lowest health in the fight (0 for a death). */
  lowest: number;
  hits: number;
  refused: number;
  slamsTaken: number;
  slamsDodged: number;
  lungesTaken: number;
  lungesDodged: number;
  eats: number;
  campPulls: number;
}

/** The world gen of the Cragkeeper rows: seed 1337's generator 4, as the bot's worlds. */
const CRAG_SEED = 1337;
const CRAG_GEN: WorldGen = { version: 4, options: { terrain: 'balanced', trees: 'few' } };

interface Place {
  world: World;
  view: CreatureWorld;
  sim: CreatureSim;
  /** Where the player starts and faces. */
  start: { x: number; y: number; z: number };
  /** Trial 1b: the ground the player stays in, and the session's story. */
  ground?: CreatureGround;
  story?: SessionStory;
}

/** The chamber of the nearest guard camp of a tier: generated once, a fresh sim per duel. */
const chambers = new Map<number, { world: World; view: CreatureWorld; landing: Place['start'] }>();

function cragPlace(tier: 1 | 2): Place {
  const camp = guardCampsNear(CRAG_SEED, CRAG_GEN).find((c) => c.tier === tier);
  if (!camp?.guard) throw new Error(`no tier ${tier} guard camp`);
  let chamber = chambers.get(tier);
  if (!chamber) {
    const setup = chamberSetup(CRAG_SEED, CRAG_GEN, camp);
    const landing = stairCells(setup.shaft)[0];
    chamber = {
      world: setup.world,
      view: setup.view,
      landing: { x: landing.x + 0.5, y: landing.y, z: landing.z + 0.5 },
    };
    chambers.set(tier, chamber);
  }
  const planner = campPlanner(CRAG_SEED, CRAG_GEN);
  const own = new CampPlanner(planner.terrain, planner.spawn, undefined, false);
  const sim = new CreatureSim(own);
  sim.spawnCamp(SpeciesId.CRAGKEEPER, camp.x, camp.z, 1, tier, camp.guard);
  return { world: chamber.world, view: chamber.view, sim, start: chamber.landing };
}

function snarlPlace(tier: 1 | 2, count: number, rng: () => number): Place {
  const arena = arenaWorld();
  arena.sim.spawnCamp(SpeciesId.SNARLSTUMP, 0, 0, count, tier);
  // Just outside the aggro radius of the camp's centre, at a seeded angle.
  const radius = fightStats(SpeciesId.SNARLSTUMP, tier).aggroRadius + 1 + rng() * 2;
  const angle = rng() * Math.PI * 2;
  const start = {
    x: 0.5 + Math.cos(angle) * radius,
    y: ARENA_G,
    z: 0.5 + Math.sin(angle) * radius,
  };
  return { ...arena, start };
}

/** Trial 1b: the player steps in through the gateway, a little off its middle (seeded). */
function yardPlace(spec: DuelSpec, count: number, rng: () => number): Place {
  const site = yardSite(spec.tier, count, spec.rules, spec.site);
  const { gate, centre } = site;
  // A little off the middle of the way in, sideways.
  const off = rng() * 2 - 1;
  const across = gate.z === centre.z ? { x: 0, z: off } : { x: off, z: 0 };
  const start = { x: gate.x + 0.5 + across.x, y: gate.y, z: gate.z + 0.5 + across.z };
  return { ...site, start };
}

/** The style of a duel's player: the seeded reaction, food only where the style eats. */
export function duelStyle(
  kind: FightStyle['kind'],
  reactionMs: number,
  eats: boolean,
  full: number = HEALTH_MAX,
): FightStyle {
  return {
    kind,
    reactionMs,
    eats,
    // In a duel there is nowhere to retreat to: a band measures the fight to its end.
    retreats: false,
    retreatBelow: BOT_RETREAT_BELOW,
    eatBelow: full - 6,
  };
}

/**
 * A foe's new state is noticed this much later at most, drawn per state (seeded): with one
 * reaction per duel every wind-up of a duel was dodged or none was (Balance 1a report).
 */
export const NOTICE_SPREAD_MS = 600;

/** Trial 1b: a player between walls looks this many steps of `EDGE` blocks ahead of itself. */
const EDGE_STEPS = 3;
const EDGE = 0.5;
/** Directions tried to either side of the wanted one, up to straight back. */
const WAY_TURNS = 8;

/** The seeded variation of duel `index` of a row (plan 6.8). */
export function duelVariation(
  seed: number,
  index: number,
): { reactionMs: number; rng: () => number; campCount: number } {
  const rng = mulberry32(deriveSeed(seed, index + 1));
  const reactionMs = 250 + rng() * 200;
  const campCount = rng() < 0.5 ? 2 : 3;
  return { reactionMs, rng, campCount };
}

function barOf(weapon: number | null, food: number): (ItemStack | null)[] {
  const slots: (ItemStack | null)[] = new Array<ItemStack | null>(INVENTORY_SLOTS).fill(null);
  if (weapon !== null) slots[0] = { item: weapon, count: 1 };
  if (food > 0) slots[1] = { item: Item.COOKED_MEAT, count: food };
  return slots;
}

/** The unit direction from (x, z) to (tx, tz), or (0, 0). */
export function towards(x: number, z: number, tx: number, tz: number): [number, number] {
  const dx = tx - x;
  const dz = tz - z;
  const d = Math.sqrt(dx * dx + dz * dz);
  return d < 1e-6 ? [0, 0] : [dx / d, dz / d];
}

/** What `wayInside` asks of a world. */
interface BlockReader {
  getBlock(x: number, y: number, z: number): number;
}

/** Whether the player can walk `EDGE_STEPS` straight on along (dx, dz) and stay in the ground. */
function clearWay(
  world: BlockReader,
  ground: CreatureGround,
  p: PlayerState,
  dx: number,
  dz: number,
): boolean {
  for (let i = 1; i <= EDGE_STEPS; i++) {
    const x = p.x + dx * i * EDGE;
    const z = p.z + dz * i * EDGE;
    if (!feetInGround(ground, { x, y: p.y, z })) return false;
    if (BLOCK_SOLID[world.getBlock(Math.floor(x), Math.floor(p.y), Math.floor(z))] === 1) {
      return false;
    }
  }
  return true;
}

/**
 * Trial 1b: between walls (and never out through the gateway) a player who wants to go along
 * `dir` takes the clear direction nearest to it, so a dodge at a wall runs along the wall
 * instead of into it; null: no way at all, it stands.
 */
export function wayInside(
  world: BlockReader,
  ground: CreatureGround,
  p: PlayerState,
  [dx, dz]: [number, number],
): [number, number] | null {
  if (clearWay(world, ground, p, dx, dz)) return [dx, dz];
  // The side the ground's middle lies on first.
  const { from, to } = ground[0];
  const cx = (from[0] + to[0] + 1) / 2 - p.x;
  const cz = (from[2] + to[2] + 1) / 2 - p.z;
  const side = dx * cz - dz * cx < 0 ? -1 : 1;
  for (let turn = 1; turn <= WAY_TURNS; turn++) {
    const a = (turn * Math.PI) / WAY_TURNS;
    for (const s of [side, -side]) {
      const x = dx * Math.cos(a) - dz * Math.sin(a) * s;
      const z = dz * Math.cos(a) + dx * Math.sin(a) * s;
      if (clearWay(world, ground, p, x, z)) return [x, z];
    }
  }
  return null;
}

/** Trial 1c: the XP of the first level whose full health is at least `health` (0 without one). */
function xpForHealth(health: number, rules: StoryRules | undefined): number {
  return LEVELS.find((xp) => maxHealthOf({ xp }, rules) >= health) ?? 0;
}

/** Runs duel `index` of a spec with a seed; deterministic. */
export function runDuel(spec: DuelSpec, seed: number, index: number): DuelResult {
  const v = duelVariation(seed, index);
  const count = spec.count === 'camp' ? v.campCount : spec.count;
  const place =
    spec.foe === 'crag'
      ? cragPlace(spec.tier)
      : spec.site
        ? yardPlace(spec, count, v.rng)
        : snarlPlace(spec.tier, count, v.rng);
  const health = spec.health ?? HEALTH_MAX;
  const xp = xpForHealth(health, spec.rules);
  const { sharp } = spec;
  const reactionMs = sharp
    ? sharp.reactionMs[0] + v.rng() * (sharp.reactionMs[1] - sharp.reactionMs[0])
    : v.reactionMs;
  const style = duelStyle(spec.style, reactionMs, spec.food > 0, maxHealthOf({ xp }, spec.rules));
  const noticeMs = sharp?.noticeMs ?? NOTICE_SPREAD_MS;
  const { sim, view } = place;
  const movement = new MovementWorld(place.world);
  const p: PlayerState = createPlayer(place.start.x, place.start.y, place.start.z);
  p.onGround = true;
  let steps = 0;
  const nowMs = (): number => (steps * 1000) / 60;
  let record: PlayerRecord = {
    ...createPlayerRecord('gathering'),
    slots: barOf(spec.weapon, spec.food),
    selectedSlot: 0,
    xp,
    health,
  };
  let lastResult: ActionResult | null = null;
  let died = false;
  const session = new LocalSession(
    {
      world: { getBlock: (x, y, z) => place.world.getBlock(x, y, z), setBlock: () => false },
      mode: 'gathering',
      pose: () => ({ x: p.x, y: p.y, z: p.z }),
      nowMs,
      creatures: () => sim,
    },
    record,
    {
      onBlocks: () => {},
      onPlayer: (r) => {
        record = r;
      },
      onResult: (_a, r) => {
        lastResult = r;
      },
      onDeath: () => {
        died = true;
      },
    },
    undefined,
    undefined,
    place.story ?? null,
  );
  const out: DuelResult = {
    won: false,
    died: false,
    timedOut: false,
    foes: spec.foe === 'crag' ? 1 : count,
    fightMs: 0,
    lowest: health,
    hits: 0,
    refused: 0,
    slamsTaken: 0,
    slamsDodged: 0,
    lungesTaken: 0,
    lungesDodged: 0,
    eats: 0,
    campPulls: 0,
  };
  const players: PlayerPoint[] = [{ x: p.x, y: p.y, z: p.z, id: SOLO_PLAYER, target: true }];
  const seen = new Map<number, { state: number; since: number }>();
  const memory: FightMemory = freshMemory();
  const killed = new Set<number>();
  let fightStart = -1;
  let eatUntil = -1;
  let eatSlot = -1;
  const melee = meleeOf(spec.weapon);
  const stats0 = { ...sim.stats };
  const foes: FoeView[] = [];
  const input: MoveInput = { ...NO_INPUT };
  const getBlock = (x: number, y: number, z: number): number => place.world.getBlock(x, y, z);
  while (nowMs() < DUEL_TIMEOUT_MS) {
    steps++;
    const now = nowMs();
    session.noteTime(now);
    if (steps % CREATURE_TICK_STEPS === 0) {
      players[0].x = p.x;
      players[0].y = p.y;
      players[0].z = p.z;
      sim.step(now, players, view);
      for (let i = 0; i < sim.strikes.count; i++) {
        const s = sim.strikes.items[i];
        if (s.player !== SOLO_PLAYER) continue;
        const c = sim.get(s.creature);
        if (c?.state === CreatureState.DAZED) out.lungesTaken++;
        else out.slamsTaken++;
        session.damage({ cause: 'creature', amount: s.damage });
        if (died) break;
      }
    }
    out.lowest = Math.min(out.lowest, record.health);
    if (died) {
      out.died = true;
      out.lowest = 0;
      break;
    }
    // What the player sees.
    foes.length = 0;
    let anyFighting = false;
    const eye = { x: p.x, y: p.y + PLAYER_EYE_HEIGHT, z: p.z };
    for (let i = 0; i < sim.count; i++) {
      const c = sim.creatures[i];
      if (c.state === CreatureState.DYING) continue;
      let mark = seen.get(c.id);
      if (!mark || mark.state !== c.state) {
        mark = { state: c.state, since: now + v.rng() * noticeMs };
        seen.set(c.id, mark);
      }
      const fighting = isFighting(c);
      anyFighting ||= fighting;
      foes.push({
        id: c.id,
        x: c.x,
        y: c.y,
        z: c.z,
        width: c.width,
        height: c.height,
        state: c.state,
        yaw: c.yaw,
        seenMs: now - mark.since,
        fighting,
        ...(place.ground && isCovered(getBlock, eye, c) ? { covered: true } : {}),
      });
    }
    if (anyFighting && fightStart < 0) fightStart = now;
    if (killed.size >= out.foes) {
      out.won = true;
      break;
    }
    // Eating runs to its end (the place input held); dodges go on meanwhile.
    if (eatUntil >= 0 && now >= eatUntil) {
      session.submit({ kind: 'eat', slot: eatSlot, item: Item.COOKED_MEAT });
      if ((lastResult as ActionResult | null)?.ok) out.eats++;
      eatUntil = -1;
    }
    const foodSlot = record.slots[1]?.item === Item.COOKED_MEAT ? 1 : -1;
    const move: FightMove = decide(
      {
        x: p.x,
        y: p.y,
        z: p.z,
        hp: record.health,
        melee,
        hitReadyMs: session.vitals.hitReadyMs,
        nowMs: now,
        foodSlot: style.eats && eatUntil < 0 ? foodSlot : -1,
        foes,
      },
      style,
      memory,
    );
    let dir: [number, number] = [0, 0];
    let round: [number, number] | null = null;
    switch (move.kind) {
      case 'hit':
        if (eatUntil >= 0) break;
        lastResult = null;
        session.submit({ kind: 'hit', creature: move.id });
        {
          const r = lastResult as ActionResult | null;
          if (r?.ok) {
            out.hits++;
            if (r.creature?.killed) killed.add(move.id);
          } else out.refused++;
        }
        break;
      case 'moveTo':
        dir = towards(p.x, p.z, move.x, move.z);
        // Behind a wall: round it.
        if (place.ground && foes.some((f) => f.covered && f.x === move.x && f.z === move.z)) {
          const step = stepRound(getBlock, place.ground, p, move.x, move.z);
          round = step ? towards(p.x, p.z, step.x, step.z) : null;
        }
        break;
      case 'moveAway':
      case 'retreat':
        dir = towards(move.x, move.z, p.x, p.z);
        break;
      case 'sideStep':
        dir = [move.dx, move.dz];
        break;
      case 'eat':
        if (eatUntil < 0) {
          eatUntil = now + EAT_MS;
          eatSlot = move.slot;
        }
        break;
      case 'wait':
        break;
    }
    if (round) dir = round;
    else if (place.ground && (dir[0] !== 0 || dir[1] !== 0)) {
      dir = wayInside(place.world, place.ground, p, dir) ?? [0, 0];
    }
    if (dir[0] !== 0 || dir[1] !== 0) {
      p.yaw = Math.atan2(-dir[0], -dir[1]);
      input.forward = 1;
    } else {
      input.forward = 0;
    }
    stepPlayer(p, input, movement, SIM_DT);
  }
  if (!out.won && !out.died) out.timedOut = true;
  const end = nowMs();
  out.fightMs = fightStart < 0 ? 0 : end - fightStart;
  out.slamsDodged = sim.stats.missed - stats0.missed;
  out.lungesDodged = sim.stats.lungeMisses - stats0.lungeMisses;
  out.campPulls = sim.stats.campPulls - stats0.campPulls;
  return out;
}

/** The readout of a row's duels (plan 6.8). */
export interface DuelReadout {
  duels: number;
  /** Time to kill, all foes of a duel (s): median and 90th percentile of won duels. */
  totalMedianS: number;
  totalP90S: number;
  /** The same per foe. */
  perFoeMedianS: number;
  perFoeP90S: number;
  /** Health lost (a death counts as 100 %), median, in percent of the health at the start. */
  lostMedianPct: number;
  /** Deaths and timeouts, percent of duels. */
  deathPct: number;
  timeoutPct: number;
  /** Means per duel. */
  hits: number;
  slamsTaken: number;
  slamsDodged: number;
  lungesTaken: number;
  lungesDodged: number;
  eats: number;
  refused: number;
}

/** The value at a share (0..1) of a sorted list (nearest rank), or NaN for none. */
export function quantile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return Number.NaN;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
  return sorted[i];
}

export function readout(results: readonly DuelResult[], health = HEALTH_MAX): DuelReadout {
  const won = results.filter((r) => r.won);
  const total = won.map((r) => r.fightMs / 1000).sort((a, b) => a - b);
  const perFoe = won.map((r) => r.fightMs / 1000 / r.foes).sort((a, b) => a - b);
  const lost = results.map((r) => ((health - r.lowest) / health) * 100).sort((a, b) => a - b);
  const n = results.length;
  const mean = (f: (r: DuelResult) => number): number =>
    results.reduce((s, r) => s + f(r), 0) / Math.max(1, n);
  return {
    duels: n,
    totalMedianS: quantile(total, 0.5),
    totalP90S: quantile(total, 0.9),
    perFoeMedianS: quantile(perFoe, 0.5),
    perFoeP90S: quantile(perFoe, 0.9),
    lostMedianPct: quantile(lost, 0.5),
    deathPct: (results.filter((r) => r.died).length / Math.max(1, n)) * 100,
    timeoutPct: (results.filter((r) => r.timedOut).length / Math.max(1, n)) * 100,
    hits: mean((r) => r.hits),
    slamsTaken: mean((r) => r.slamsTaken),
    slamsDodged: mean((r) => r.slamsDodged),
    lungesTaken: mean((r) => r.lungesTaken),
    lungesDodged: mean((r) => r.lungesDodged),
    eats: mean((r) => r.eats),
    refused: mean((r) => r.refused),
  };
}

/** Runs `duels` duels of a spec (indices 0..duels − 1) and reads them out. */
export function runRow(spec: DuelSpec, seed: number, duels: number): DuelReadout {
  const results: DuelResult[] = [];
  for (let i = 0; i < duels; i++) results.push(runDuel(spec, seed, i));
  return readout(results, spec.health);
}
