// The goal bot's hunt (Phase 9 part C): walk to the nearest camp of a species, chase the
// nearest live creature cell by cell, hit it every cooldown while within reach, give up on
// one after a minute of bot time; and what the run measured.
import {
  BOT_MIN_HEALTH,
  EAT_MS,
  FALL_FREE_BLOCKS,
  HEALTH_MAX,
  PLAYER_EYE_HEIGHT,
  SPRINT_SPEED,
  WORLD_HEIGHT,
} from '../game/config';
import { CreatureState } from '../creatures/brain';
import type { Camp } from '../creatures/camps';
import type { Creature } from '../creatures/brain';
import { speciesById } from '../creatures/species';
import { ITEMS, Item, itemLabel } from '../items/items';
import { BLOCK_SOLID, Block } from '../world/blocks';
import { HUNT_DROPS, distanceToBox } from '../hunting/attack';
import type { Bot, Cell } from './Bot';
import { fightOne, hostileCampsNear, inHostileZone } from './fight';
import { type Cell as WalkCell, walkTo } from './walk';

/** Bot time after which the bot gives up on one creature and takes the next. */
export const HUNT_GIVE_UP_MS = 60_000;
/** Give-ups in a row that fail the run. */
export const HUNT_GIVE_UPS_MAX = 5;
/** How far the bot looks for a camp of the species (blocks from where it stands). */
export const HUNT_CAMP_RADIUS = 256;
/** The bot eats cooked meat below this health (the plan's `BOT_MIN_HEALTH + 6`). */
export const BOT_EAT_BELOW = BOT_MIN_HEALTH + 6;
/** How close to a camp's centre the walk there ends (blocks). */
const CAMP_NEAR = 8;
/** The chase's search: this far beyond the bot and the creature, at most this many cells. */
const CHASE_MARGIN = 8;
const CHASE_CELLS = 20_000;
/** Creatures farther from the bot than this are not chased (another camp's). */
const CHASE_RADIUS = 40;
/** Waiting for a camp's creatures to appear: this many seconds of bot time at most. */
const CAMP_WAIT_S = 30;

/** Hunting of one task (only tasks with a hunt are listed). */
export interface TaskHunting {
  task: number;
  kills: number;
  hits: number;
  giveUps: number;
}

/** What hunting measured over the run (Phase 9 part C). */
export interface BotHunting {
  kills: number;
  hits: number;
  giveUps: number;
  /** Pieces of cooked meat eaten. */
  eats: number;
  tasks: TaskHunting[];
}

export function emptyHunting(): BotHunting {
  return { kills: 0, hits: 0, giveUps: 0, eats: 0, tasks: [] };
}

function taskEntry(hunting: BotHunting, task: number): TaskHunting {
  let entry = hunting.tasks.find((t) => t.task === task);
  if (!entry) {
    entry = { task, kills: 0, hits: 0, giveUps: 0 };
    hunting.tasks.push(entry);
  }
  return entry;
}

/** The species whose kill drops `item`, in table order (none: null). */
export function speciesDropping(item: number): number | null {
  for (const [species, drops] of HUNT_DROPS) {
    if (drops.some((d) => d.item === item)) return species;
  }
  return null;
}

/** The weapon in hand: a sword (Story 1a), the spear, else any tool, else the hand. */
export function holdWeapon(bot: Bot): void {
  // Story 1a: a sword the bot was given (a story chest) first, in the guard fight's order.
  for (const weapon of [Item.IRON_SWORD, Item.STONE_SWORD, Item.ANTLER_SPEAR]) {
    if (bot.count(weapon) > 0) {
      bot.hold(weapon);
      return;
    }
  }
  const tool = ITEMS.find((i) => i.tool !== null && bot.count(i.id) > 0);
  if (tool) bot.hold(tool.id);
}

/**
 * The nearest camp of the species within `HUNT_CAMP_RADIUS`, the spawn camp included, not
 * one of `exclude` (found empty, by camp id).
 */
function nearestCamp(bot: Bot, species: number, exclude: ReadonlyMap<number, number>): Camp | null {
  const sim = bot.startCreatures();
  const [x, , z] = bot.cell;
  const r = HUNT_CAMP_RADIUS;
  const camps: Camp[] = [];
  sim.planner.campsIn(x - r, z - r, x + r, z + r, camps);
  const own = sim.planner.spawnCamp();
  if (own) camps.push(own);
  // Story 1a: the story's camps placed now.
  camps.push(...sim.placedStoryCamps());
  let best: Camp | null = null;
  let bestD = Infinity;
  // Animal camps inside a hostile zone are skipped (Phase 9 part D).
  const zones = bot.avoidHostile ? hostileCampsNear(bot, x - r, z - r, x + r, z + r) : [];
  for (const c of camps) {
    if (c.species !== species || exclude.has(c.id)) continue;
    if (inHostileZone(zones, c.x, c.z)) continue;
    const d = Math.hypot(c.x - x, c.z - z);
    if (d <= r && d < bestD) [best, bestD] = [c, d];
  }
  return best;
}

/** The cell above the top solid block of a column (water and leaves count as solid ground). */
export function surfaceCell(bot: Bot, x: number, z: number): Cell {
  for (let y = WORLD_HEIGHT - 2; y > 0; y--) {
    const block = bot.block([x, y, z]);
    if (BLOCK_SOLID[block] === 1 || block === Block.WATER) return [x, y + 1, z];
  }
  return [x, 1, z];
}

/** Water columns in a row a straight walk may cross (a stream, never a lake). */
const STRAIGHT_WATER_MAX = 6;

/** Whether the straight line from the bot to the camp crosses no lake (`STRAIGHT_WATER_MAX`). */
function dryLine(bot: Bot, camp: Camp): boolean {
  const [x0, , z0] = bot.cell;
  const n = Math.ceil(Math.hypot(camp.x - x0, camp.z - z0));
  let run = 0;
  for (let i = 0; i <= n; i++) {
    const x = Math.floor(x0 + ((camp.x - x0) * i) / Math.max(1, n));
    const z = Math.floor(z0 + ((camp.z - z0) * i) / Math.max(1, n));
    const [, y] = surfaceCell(bot, x, z);
    run = bot.block([x, y - 1, z]) === Block.WATER ? run + 1 : 0;
    if (run > STRAIGHT_WATER_MAX) return false;
  }
  return true;
}

/** The nearest live creature of the species within `CHASE_RADIUS`, not in `skip`. */
function nearestCreature(bot: Bot, species: number, skip: ReadonlySet<number>): Creature | null {
  const sim = bot.startCreatures();
  let best: Creature | null = null;
  let bestD = Infinity;
  for (let i = 0; i < sim.count; i++) {
    const c = sim.creatures[i];
    if (c.species.id !== species || c.state === CreatureState.DYING || skip.has(c.id)) continue;
    const d = Math.hypot(c.x - bot.pose.x, c.z - bot.pose.z);
    if (d <= CHASE_RADIUS && d < bestD) [best, bestD] = [c, d];
  }
  return best;
}

/**
 * A way on foot (`walkTo`: never into water or leaves, drops without damage) from where the
 * bot stands to a cell `goal` accepts, within `radius` of both; null if there is none.
 */
export function landWay(
  bot: Bot,
  goal: (x: number, y: number, z: number) => boolean,
  to: { x: number; z: number },
  radius: number,
  maxCells: number,
): WalkCell[] | null {
  const [x, y, z] = bot.cell;
  const path: WalkCell[] = [];
  const minX = Math.min(x, to.x) - radius;
  const maxX = Math.max(x, to.x) + radius;
  const minZ = Math.min(z, to.z) - radius;
  const maxZ = Math.max(z, to.z) + radius;
  // While hunting (chapter 6) the bot keeps out of hostile zones (Phase 9 part D); it
  // starts in one only if it stands there already.
  const zones =
    bot.avoidHostile && !inHostileZone(hostileCampsNear(bot, x, z, x, z), x, z)
      ? hostileCampsNear(bot, minX, minZ, maxX, maxZ)
      : [];
  const steps = walkTo({ block: (bx, by, bz) => bot.block([bx, by, bz]) }, { x, y, z }, goal, {
    path,
    maxCells,
    maxDrop: FALL_FREE_BLOCKS,
    minX,
    maxX,
    minZ,
    maxZ,
    allowed: zones.length === 0 ? undefined : (cx, _cy, cz) => !inHostileZone(zones, cx, cz),
  });
  return steps === null ? null : path;
}

/** Bot time passes without moving (waiting for a cooldown, a camp). */
export function wait(bot: Bot, ms: number): void {
  bot.clockMs += ms;
  bot.advanceCreatures();
}

/** Eats cooked meat while health is low and there is some (Phase 9 part C). */
export function eatIfLow(bot: Bot): void {
  const record = bot.session.record;
  if (record.health >= BOT_EAT_BELOW || record.health >= HEALTH_MAX) return;
  if (bot.count(Item.COOKED_MEAT) === 0) return;
  bot.hold(Item.COOKED_MEAT);
  const slot = bot.session.record.selectedSlot;
  bot.clockMs += EAT_MS;
  bot.submit({ kind: 'eat', slot, item: Item.COOKED_MEAT });
  bot.hunting.eats++;
}

/**
 * Kills one creature of the species: the nearest camp not found empty lately, then a chase.
 * A camp without a live creature is left until its respawn time has passed; with none left
 * the bot waits for the earliest. A creature not killed within `HUNT_GIVE_UP_MS` is left for
 * the next; `HUNT_GIVE_UPS_MAX` in a row fail the run.
 */
export function huntOne(bot: Bot, species: number): void {
  const kind = speciesById(species);
  const name = kind?.name ?? `species ${species}`;
  for (let attempt = 0; attempt < 40; attempt++) {
    for (const [id, until] of bot.emptyCamps) if (until <= bot.clockMs) bot.emptyCamps.delete(id);
    const camp = nearestCamp(bot, species, bot.emptyCamps);
    if (!camp) {
      if (bot.emptyCamps.size === 0) {
        bot.fail(`no ${name} camp within ${HUNT_CAMP_RADIUS} (no habitat)`);
      }
      const due = Math.min(...bot.emptyCamps.values());
      if (!Number.isFinite(due)) bot.fail(`no ${name} camp within ${HUNT_CAMP_RADIUS} over land`);
      wait(bot, Math.max(1000, due - bot.clockMs));
      continue;
    }
    // Never a straight walk across water (Balance 1a: longer chases took the bot to a camp
    // over a lake, where it drowned). Such a camp is never tried again (`Infinity`).
    if (!walkToCamp(bot, camp, !dryLine(bot, camp))) {
      bot.emptyCamps.set(camp.id, Infinity);
      continue;
    }
    if (chase(bot, species, name)) return;
    bot.emptyCamps.set(camp.id, bot.clockMs + (kind?.respawnMs ?? 0));
  }
  bot.fail(`no ${name} to hunt`);
}

/**
 * Up to the surface where the bot stands, then on foot over land to the camp. Without a
 * way over land a straight walk (`goTo`), unless `landOnly` (Phase 9 part D: a fight goes
 * to another camp instead): then false.
 */
export function walkToCamp(bot: Bot, camp: Camp, landOnly = false): boolean {
  const near = (): boolean =>
    Math.hypot(camp.x + 0.5 - bot.pose.x, camp.z + 0.5 - bot.pose.z) <= CAMP_NEAR;
  if (!near()) {
    // Never through the sea, which a straight dig would flood.
    const search = (): WalkCell[] | null =>
      landWay(
        bot,
        (x, _y, z) => Math.hypot(camp.x - x, camp.z - z) <= CAMP_NEAR,
        camp,
        32,
        600_000,
      );
    // From where it stands first (Balance 1a: the column's top may be a tree's leaves, where
    // no walk starts), else from the surface.
    let way = bot.solid([bot.cell[0], bot.cell[1] - 1, bot.cell[2]]) ? search() : null;
    if (!way) {
      const [bx, , bz] = bot.cell;
      bot.goTo(surfaceCell(bot, bx, bz));
      way = search();
    }
    if (way) bot.walkPath(way);
    else if (landOnly) return false;
    else bot.goTo(surfaceCell(bot, camp.x, camp.z), near);
  }
  bot.loadAround(camp.x, camp.z);
  return true;
}

/**
 * Chases the creatures of the species near the bot until one dies (true), none is left or
 * one was given up on (false: the bot tries another camp).
 */
function chase(bot: Bot, species: number, name: string): boolean {
  const stats = taskEntry(bot.hunting, bot.task);
  const skip = new Set<number>();
  for (let waited = 0; ;) {
    const target = nearestCreature(bot, species, skip);
    if (!target) {
      // A camp fills when the bot comes near: give it a few seconds.
      if (waited++ >= CAMP_WAIT_S) return false;
      wait(bot, 1000);
      continue;
    }
    const id = target.id;
    const startMs = bot.clockMs;
    for (let guard = 0; ; guard++) {
      if (guard > 20_000) bot.fail(`the chase of ${name} ${id} does not end`);
      eatIfLow(bot);
      const c = bot.creatures?.get(id) ?? null;
      if (!c || c.state === CreatureState.DYING) break;
      if (bot.clockMs - startMs > HUNT_GIVE_UP_MS) {
        stats.giveUps++;
        bot.hunting.giveUps++;
        skip.add(id);
        if (++bot.giveUpsInARow >= HUNT_GIVE_UPS_MAX) {
          bot.fail(`gave up on ${HUNT_GIVE_UPS_MAX} ${name}s in a row`);
        }
        // Its camp is hard to reach on foot (water, a cliff): try another one.
        return false;
      }
      const eye = { x: bot.pose.x, y: bot.pose.y + PLAYER_EYE_HEIGHT, z: bot.pose.z };
      const box = { x: c.x, y: c.y, z: c.z, ...c.species.box };
      holdWeapon(bot);
      if (distanceToBox(eye.x, eye.y, eye.z, box) <= bot.melee().reach) {
        if (bot.clockMs < bot.hitReadyMs) {
          wait(bot, bot.hitReadyMs - bot.clockMs);
          continue;
        }
        holdWeapon(bot);
        bot.submit({ kind: 'hit', creature: id });
        stats.hits++;
        bot.hunting.hits++;
        if (bot.creatures?.get(id)?.state === CreatureState.DYING) {
          stats.kills++;
          bot.hunting.kills++;
          bot.giveUpsInARow = 0;
          return true;
        }
        continue;
      }
      // One cell on foot towards a cell within reach of it; the sim follows the bot's clock.
      const way = landWay(
        bot,
        (x, y, z) =>
          distanceToBox(x + 0.5, y + PLAYER_EYE_HEIGHT, z + 0.5, box) <= bot.melee().reach - 0.5,
        { x: Math.floor(c.x), z: Math.floor(c.z) },
        CHASE_MARGIN,
        CHASE_CELLS,
      );
      if (!way || way.length < 2) {
        // Nowhere to stand near it now (across water, up a cliff): wait for it to move.
        wait(bot, 250);
        continue;
      }
      // A player sprints after a fleeing animal (Balance 1a: with melee reach 2.5 the walk
      // never caught a Bramblebuck); one 4-neighbour cell at a time, the zig-zag is the detour
      // the path factor stands for elsewhere.
      bot.walkPath(way, 1, SPRINT_SPEED);
      bot.loadAround(c.x, c.z);
    }
  }
}

/** Gets `n` of a hunt drop by hunting the species that drops it. */
export function huntFor(bot: Bot, item: number, n: number): void {
  const species = speciesDropping(item);
  if (species === null) bot.fail(`no way to get ${itemLabel(item)}`);
  const hostile = speciesById(species)?.hostile === true;
  for (let guard = 0; bot.count(item) < n; guard++) {
    if (guard > 50) bot.fail(`cannot hunt ${n} ${itemLabel(item)}`);
    // A hostile species' drop (heartwood) is fought for (Phase 9 part D).
    if (hostile) fightOne(bot, species);
    else huntOne(bot, species);
  }
}
