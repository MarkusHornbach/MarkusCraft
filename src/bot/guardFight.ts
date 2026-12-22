// The goal bot's guard fight (Phase 9 part E1): the nearest guarded chamber, down its stair,
// the fight through the fight policy (Balance 1a: dodges, side-steps, salve moss when low),
// out of reach on the stair to heal, and back up when the guard is beaten.
import { FALL_FREE_BLOCKS, GUARD_TRIP_RADIUS, PLAYER_EYE_HEIGHT } from '../game/config';
import { type Creature, CreatureState } from '../creatures/brain';
import { type Camp, campPlanner } from '../creatures/camps';
import { distanceToBox } from '../hunting/attack';
import { Item } from '../items/items';
import { SHAFT_HALF, type Shaft, shaftTopCell } from '../world/generation/shafts';
import type { Bot } from './Bot';
import { freshMemory } from '../combat/policy';
import { fightEntry, inHostileZone } from './fight';
import { landWay, wait } from './hunt';
import { type SeenStates, botDecide, botFoes, stepFrom } from './policyFight';
import { type Cell as WalkCell, isStanding, walkTo } from './walk';

/** Bot time after which the bot gives up a guard fight and climbs out. */
export const GUARD_GIVE_UP_MS = 120_000;
/** Give-ups in a row that fail the run. */
export const GUARD_GIVE_UPS_MAX = 3;
/** How far the side-step takes the bot from the lunge's line (centre to line). */
const SIDE_STEP_CLEAR = 2.2;
/** The step where the bot waits out of reach: this far above the chamber's floor. */
const SAFE_STEP = 6;

const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** The world the walk search reads: the bot's blocks. */
function walkWorld(bot: Bot) {
  return { block: (x: number, y: number, z: number) => bot.block([x, y, z]) };
}

/** The guard camps within `GUARD_TRIP_RADIUS`, nearest first. */
function guardCampsNear(bot: Bot): Camp[] {
  const sim = bot.startCreatures();
  const [x, , z] = bot.cell;
  const r = GUARD_TRIP_RADIUS;
  const out: Camp[] = [];
  sim.planner.guards.campsIn(x - r, z - r, x + r, z + r, out);
  return out
    .filter((c) => Math.hypot(c.x - x, c.z - z) <= r && !nearZone(bot, c))
    .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
}

/**
 * Story 2a: whether a guard camp's shaft footprint touches the zone of a hostile camp the bot
 * keeps away from (story worlds with natural camps; never in the adventure's chapter 8).
 */
function nearZone(bot: Bot, camp: Camp): boolean {
  if (!camp.guard) return false;
  const { shaftX: x, shaftZ: z } = camp.guard;
  const h = SHAFT_HALF;
  const zones = bot.avoidZonesNear(x - h, z - h, x + h, z + h);
  if (zones.length === 0) return false;
  for (let dz = -h; dz <= h; dz++) {
    for (let dx = -h; dx <= h; dx++) if (inHostileZone(zones, x + dx, z + dz)) return true;
  }
  return false;
}

/** A way inside the shaft's footprint from where the bot stands to a cell `goal` accepts. */
function shaftWay(
  bot: Bot,
  shaft: Shaft,
  goal: (x: number, y: number, z: number) => boolean,
): WalkCell[] | null {
  const [x, y, z] = bot.cell;
  const path: WalkCell[] = [];
  const steps = walkTo(walkWorld(bot), { x, y, z }, goal, {
    path,
    maxDrop: FALL_FREE_BLOCKS,
    minX: shaft.x - SHAFT_HALF,
    maxX: shaft.x + SHAFT_HALF,
    minZ: shaft.z - SHAFT_HALF,
    maxZ: shaft.z + SHAFT_HALF,
  });
  return steps === null ? null : path;
}

/** Walks inside the shaft to a cell at height `y` (the first the search finds). */
function walkShaftTo(bot: Bot, shaft: Shaft, y: number): boolean {
  if (bot.cell[1] === y) return true;
  const way = shaftWay(bot, shaft, (_x, cy) => cy === y);
  if (!way) return false;
  bot.walkPath(way);
  return true;
}

/** Eats salve moss, else cooked meat, once; false if there is none or health is full. */
function eatOnce(bot: Bot): boolean {
  if (bot.session.record.health >= bot.fullHealth) return false;
  const food = [Item.SALVE_MOSS, Item.COOKED_MEAT].find((f) => bot.count(f) > 0);
  if (food === undefined) return false;
  bot.eat(food);
  return true;
}

/** The weapon in hand: the iron sword, else the stone sword, else the spear, else a tool. */
function holdBest(bot: Bot): void {
  for (const weapon of [Item.IRON_SWORD, Item.STONE_SWORD, Item.ANTLER_SPEAR]) {
    if (bot.count(weapon) > 0) {
      bot.hold(weapon);
      return;
    }
  }
}

/**
 * The lunge's side-step: away from the line the guard faces along (its drawn yaw; the bot
 * never reads the aim), one cell at a time on the floor, towards the side with more free
 * cells, until `SIDE_STEP_CLEAR` from the line or no cell takes it further.
 */
function sideStep(bot: Bot, c: Creature): void {
  const fx = Math.sin(c.yaw);
  const fz = Math.cos(c.yaw);
  const off = (x: number, z: number): number => (x - c.x) * fz - (z - c.z) * fx;
  const world = walkWorld(bot);
  // The side with more free cells next to the bot.
  let side = Math.sign(off(bot.pose.x, bot.pose.z)) || 1;
  const free = (sign: number): number => {
    const [x, y, z] = bot.cell;
    let n = 0;
    for (const [dx, dz] of SIDES) {
      if (Math.sign(off(x + dx + 0.5, z + dz + 0.5) - off(bot.pose.x, bot.pose.z)) !== sign) {
        continue;
      }
      if (isStanding(world, x + dx, y, z + dz)) n++;
    }
    return n;
  };
  if (Math.abs(off(bot.pose.x, bot.pose.z)) < 0.5) side = free(1) >= free(-1) ? 1 : -1;
  for (let step = 0; step < 3; step++) {
    if (Math.abs(off(bot.pose.x, bot.pose.z)) >= SIDE_STEP_CLEAR) return;
    const [x, y, z] = bot.cell;
    let best: WalkCell | null = null;
    let bestOff = side * off(bot.pose.x, bot.pose.z);
    for (const [dx, dz] of SIDES) {
      if (!isStanding(world, x + dx, y, z + dz)) continue;
      const o = side * off(x + dx + 0.5, z + dz + 0.5);
      if (o > bestOff) [best, bestOff] = [{ x: x + dx, y, z: z + dz }, o];
    }
    if (!best) return;
    bot.walkPath([{ x, y, z }, best]);
  }
}

/** The guard of the camp, alive, or null. */
function guardOf(bot: Bot, camp: Camp): Creature | null {
  const sim = bot.startCreatures();
  for (let i = 0; i < sim.count; i++) {
    const c = sim.creatures[i];
    if (c.campId === camp.id && c.state !== CreatureState.DYING) return c;
  }
  return null;
}

/**
 * Defeats one Cragkeeper: the nearest guarded chamber within `GUARD_TRIP_RADIUS` reachable
 * over land, its stair down to the step above the floor, a fight on the floor, the stair up.
 * A fight not won within `GUARD_GIVE_UP_MS` ends on the stair; `GUARD_GIVE_UPS_MAX` in a row
 * fail the run.
 */
export function fightGuard(bot: Bot): void {
  const unreachable = new Set<number>();
  for (let attempt = 0; attempt < 12; attempt++) {
    const camp = guardCampsNear(bot).find((c) => !unreachable.has(c.id)) ?? null;
    if (!camp) bot.fail(`no guarded chamber within ${GUARD_TRIP_RADIUS} over land`);
    const shaft = bot.startCreatures().planner.guards.shaftOf(camp);
    if (!shaft) {
      unreachable.add(camp.id);
      continue;
    }
    const top = shaftTopCell(shaft);
    // The adventure's shafts lie near the way (32); in a large story world the land way
    // may bend round water and hostile zones, so a wider box is tried before giving up.
    let way: WalkCell[] | null = null;
    // Out of a pit first (a story task may have left the bot in one).
    bot.climbOut();
    for (const radius of [32, 128, 256]) {
      way = landWay(
        bot,
        (x, y, z) => x === top.x && y === top.y && z === top.z,
        top,
        radius,
        radius === 32 ? 900_000 : 2_500_000,
      );
      if (way) break;
    }
    if (!way) {
      unreachable.add(camp.id);
      continue;
    }
    bot.walkPath(way);
    bot.loadAround(shaft.x, shaft.z);
    const result = fightInChamber(bot, camp, shaft);
    // Out of the shaft again, by its stair.
    walkShaftTo(bot, shaft, top.y);
    if (result === 'won') {
      bot.guardTier = camp.tier;
      return;
    }
    if (result === 'noWay') unreachable.add(camp.id);
  }
  bot.fail('no Cragkeeper to fight');
}

/** The fight in one chamber, from its stair. */
function fightInChamber(bot: Bot, camp: Camp, shaft: Shaft): 'won' | 'gaveUp' | 'noWay' {
  const stats = fightEntry(bot.enemies, bot.task);
  const floor = shaft.floor;
  if (!walkShaftTo(bot, shaft, floor + 3)) return 'noWay';
  // Full health before stepping down.
  while (bot.session.record.health < bot.fullHealth && eatOnce(bot)) stats.eats++;
  stats.fights++;
  const startMs = bot.clockMs;
  const seen: SeenStates = new Map();
  const memory = freshMemory();
  const done = (result: 'won' | 'gaveUp'): 'won' | 'gaveUp' => {
    stats.fightMs += bot.clockMs - startMs;
    return result;
  };
  for (let guard = 0; ; guard++) {
    if (guard > 40_000) bot.fail('the guard fight does not end');
    stats.lowest = Math.min(stats.lowest, bot.session.record.health);
    const c = guardOf(bot, camp);
    if (!c) {
      // Beaten (or not there yet on the first look: the camp wakes as the bot comes down).
      if (bot.cell[1] === floor && guard > 0) {
        stats.kills++;
        bot.giveUpsInARow = 0;
        return done('won');
      }
      if (!walkShaftTo(bot, shaft, floor)) return 'noWay';
      wait(bot, 250);
      if (!guardOf(bot, camp) && guard > 200) return 'noWay';
      continue;
    }
    if (bot.clockMs - startMs > GUARD_GIVE_UP_MS) {
      stats.giveUps++;
      if (++bot.giveUpsInARow >= GUARD_GIVE_UPS_MAX) {
        bot.fail(`gave up on ${GUARD_GIVE_UPS_MAX} Cragkeepers in a row`);
      }
      return done('gaveUp');
    }
    if (bot.cell[1] !== floor && !walkShaftTo(bot, shaft, floor)) return 'noWay';
    holdBest(bot);
    const foes = botFoes(bot, (f) => f.id === c.id, seen);
    const food = bot.count(Item.SALVE_MOSS) > 0 || bot.count(Item.COOKED_MEAT) > 0;
    const move = botDecide(bot, foes, food, memory);
    switch (move.kind) {
      case 'hit':
        holdBest(bot);
        bot.submit({ kind: 'hit', creature: move.id });
        break;
      case 'wait':
        wait(bot, bot.clockMs < bot.hitReadyMs ? Math.min(100, bot.hitReadyMs - bot.clockMs) : 100);
        break;
      case 'eat':
        if (eatOnce(bot)) stats.eats++;
        else wait(bot, 100);
        break;
      case 'retreat':
        // No food: up the stair out of its reach; it gives up and heals, so does the bot.
        stats.retreats++;
        walkShaftTo(bot, shaft, floor + SAFE_STEP);
        for (let w = 0; bot.session.record.health < bot.fullHealth; w++) {
          if (w > 600) bot.fail('no regeneration on the stair');
          bot.pass(1000);
        }
        walkShaftTo(bot, shaft, floor + 3);
        break;
      case 'sideStep':
        // The lunge's line from the drawn facing, on the floor.
        sideStep(bot, c);
        wait(bot, 100);
        break;
      case 'moveAway':
        stepFrom(bot, move.x, move.z, floor);
        break;
      case 'moveTo': {
        if (c.state !== CreatureState.IDLE && c.state !== CreatureState.WANDER) {
          // It comes to the bot (chase, lunge, daze, return).
          wait(bot, 100);
          break;
        }
        // Not noticed yet: one step towards it on the floor.
        const box = { x: c.x, y: c.y, z: c.z, width: c.width, height: c.height };
        const way = shaftWay(
          bot,
          shaft,
          (x, y, z) =>
            y === floor &&
            distanceToBox(x + 0.5, y + PLAYER_EYE_HEIGHT, z + 0.5, box) <= bot.melee().reach - 0.5,
        );
        if (!way || way.length < 2) wait(bot, 250);
        else bot.walkPath(way, 1);
        break;
      }
    }
  }
}

/** Whether a cell lies in the footprint of a guarded shaft, below its collar (9E1 AC9.2). */
export function inGuardedShaft(bot: Bot, x: number, y: number, z: number): boolean {
  // The planner, not the sim: the sim starts with the hunting chapter.
  const guards = campPlanner(bot.seed, bot.gen).guards;
  const camp = guards.campAt(x, z);
  if (!camp) return false;
  const shaft = guards.shaftOf(camp);
  return shaft !== null && y <= shaft.top;
}
