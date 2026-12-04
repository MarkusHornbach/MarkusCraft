// The goal bot's fights (Phase 9 part D): keeping out of hostile zones while hunting, and in
// chapter 7 walking to a hostile camp, hitting a Snarlstump at the cooldown, stepping back
// from its wind-up after a human reaction time, eating or retreating when low; what it measured.
import {
  ATTACK_COOLDOWN_MS,
  BOT_MIN_HEALTH,
  HEALTH_MAX,
  HOSTILE_CHASE_LEASH,
  PLAYER_EYE_HEIGHT,
  REACH,
  SNARL_STRIKE_REACH,
} from '../game/config';
import { type Creature, CreatureState } from '../creatures/brain';
import type { Camp } from '../creatures/camps';
import { speciesById } from '../creatures/species';
import { boxGap } from '../enemies/hostile';
import { HOSTILE_ZONE } from '../enemies/tiers';
import { distanceToBox } from '../hunting/attack';
import { Item } from '../items/items';
import type { Bot } from './Bot';
import { eatIfLow, holdWeapon, landWay, surfaceCell, wait, walkToCamp } from './hunt';
import { isStanding } from './walk';

/** How far the bot looks for a hostile camp to fight at (blocks from where it stands). */
export const FIGHT_CAMP_RADIUS = 320;
/** A player's reaction: the bot steps back this long after a wind-up started (bot time). */
export const BOT_REACTION_MS = 300;
/** Bot time after which the bot gives up a fight and tries another camp. */
export const FIGHT_GIVE_UP_MS = 90_000;
/** Give-ups in a row that fail the run. */
export const FIGHT_GIVE_UPS_MAX = 5;
/** Below this health with no food the bot retreats and waits for full health. */
export const BOT_RETREAT_BELOW = BOT_MIN_HEALTH + 4;
/** How far from the camp's centre the retreat goes: beyond the chase leash. */
const RETREAT_DISTANCE = HOSTILE_CHASE_LEASH + 12;
/** Creatures farther from the bot than this are not fought (another camp's). */
const FIGHT_RADIUS = 40;
/** Waiting for a camp's creatures to appear: this many seconds of bot time at most. */
const CAMP_WAIT_S = 30;
/** The bot keeps this far from a wind-up (gap between the boxes). */
const DODGE_GAP = SNARL_STRIKE_REACH + 0.5;

/** Fights of one task (only tasks with a fight are listed). */
export interface TaskFights {
  task: number;
  fights: number;
  kills: number;
  giveUps: number;
  /** Slams that struck the bot, and slams on it that missed. */
  slamsTaken: number;
  slamsDodged: number;
  /** Phase 9 part E1: lunges that struck the bot, and lunges on it that missed. */
  lungesTaken: number;
  lungesDodged: number;
  /** The lowest health during the task (`HEALTH_MAX` if never hit). */
  lowest: number;
  eats: number;
  retreats: number;
}

/** Hostile creatures in one chapter (only chapters with any are listed). */
export interface ChapterEnemies {
  chapter: number;
  /** Chases started on the bot, and the health creatures took from it. */
  aggro: number;
  damage: number;
  /** Phase 9 part E1: chases guards started, and moves into a guarded shaft's footprint. */
  guardAggro: number;
  guardStands: number;
}

/** What hostile creatures did over the run (Phase 9 part D). */
export interface BotEnemies {
  chapters: ChapterEnemies[];
  tasks: TaskFights[];
}

export function emptyEnemies(): BotEnemies {
  return { chapters: [], tasks: [] };
}

export function fightEntry(enemies: BotEnemies, task: number): TaskFights {
  let entry = enemies.tasks.find((t) => t.task === task);
  if (!entry) {
    entry = {
      task,
      fights: 0,
      kills: 0,
      giveUps: 0,
      slamsTaken: 0,
      slamsDodged: 0,
      lungesTaken: 0,
      lungesDodged: 0,
      lowest: HEALTH_MAX,
      eats: 0,
      retreats: 0,
    };
    enemies.tasks.push(entry);
  }
  return entry;
}

export function chapterEntry(enemies: BotEnemies, chapter: number): ChapterEnemies {
  let entry = enemies.chapters.find((c) => c.chapter === chapter);
  if (!entry) {
    entry = { chapter, aggro: 0, damage: 0, guardAggro: 0, guardStands: 0 };
    enemies.chapters.push(entry);
  }
  return entry;
}

/** Hostile camps whose zone may touch the box (any hostile species). */
export function hostileCampsNear(
  bot: Bot,
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
): Camp[] {
  const sim = bot.startCreatures();
  const out: Camp[] = [];
  const r = HOSTILE_ZONE;
  sim.planner.hostile.campsIn(minX - r, minZ - r, maxX + r, maxZ + r, out);
  return out.filter((c) => speciesById(c.species)?.hostile === true);
}

/** Whether a column lies inside the zone of one of the camps (`HOSTILE_ZONE` of its centre). */
export function inHostileZone(camps: readonly Camp[], x: number, z: number): boolean {
  for (const c of camps) {
    const dx = c.x + 0.5 - (x + 0.5);
    const dz = c.z + 0.5 - (z + 0.5);
    if (dx * dx + dz * dz <= HOSTILE_ZONE * HOSTILE_ZONE) return true;
  }
  return false;
}

/** The nearest hostile camp of the species within `FIGHT_CAMP_RADIUS`, not in `exclude`. */
function nearestHostileCamp(
  bot: Bot,
  species: number,
  exclude: ReadonlyMap<number, number>,
): Camp | null {
  const [x, , z] = bot.cell;
  const r = FIGHT_CAMP_RADIUS;
  let best: Camp | null = null;
  let bestD = Infinity;
  for (const c of hostileCampsNear(bot, x - r, z - r, x + r, z + r)) {
    if (c.species !== species || exclude.has(c.id)) continue;
    const d = Math.hypot(c.x - x, c.z - z);
    if (d <= r && d < bestD) [best, bestD] = [c, d];
  }
  return best;
}

/** The nearest live creature of the species within `FIGHT_RADIUS`, not in `skip`. */
function nearestFoe(bot: Bot, species: number, skip: ReadonlySet<number>): Creature | null {
  const sim = bot.startCreatures();
  let best: Creature | null = null;
  let bestD = Infinity;
  for (let i = 0; i < sim.count; i++) {
    const c = sim.creatures[i];
    if (c.species.id !== species || c.state === CreatureState.DYING || skip.has(c.id)) continue;
    const d = Math.hypot(c.x - bot.pose.x, c.z - bot.pose.z);
    if (d <= FIGHT_RADIUS && d < bestD) [best, bestD] = [c, d];
  }
  return best;
}

/**
 * Defeats one creature of a hostile species: the nearest hostile camp not found empty
 * lately, then a fight. A fight not won within `FIGHT_GIVE_UP_MS` is left for another camp;
 * `FIGHT_GIVE_UPS_MAX` in a row fail the run.
 */
export function fightOne(bot: Bot, species: number): void {
  const kind = speciesById(species);
  const name = kind?.name ?? `species ${species}`;
  for (let attempt = 0; attempt < 40; attempt++) {
    for (const [id, until] of bot.emptyCamps) if (until <= bot.clockMs) bot.emptyCamps.delete(id);
    const camp = nearestHostileCamp(bot, species, bot.emptyCamps);
    if (!camp) {
      // Camps without a way over land never come back (`Infinity`).
      const due = Math.min(...bot.emptyCamps.values());
      if (!Number.isFinite(due)) bot.fail(`no ${name} camp within ${FIGHT_CAMP_RADIUS} over land`);
      wait(bot, Math.max(1000, due - bot.clockMs));
      continue;
    }
    if (!walkToCamp(bot, camp, true)) {
      // No way over land (across the sea, which a straight walk would drown in).
      bot.emptyCamps.set(camp.id, Infinity);
      continue;
    }
    const result = fightAt(bot, camp, species, name);
    if (result === 'won') {
      // Out of the camp's reach before anything else (Phase 9 part E1): its other creatures
      // kept striking while the bot crafted there.
      leaveCampOnFoot(bot, camp);
      return;
    }
    // An empty camp until its respawn; a lost fight for a minute (another camp first).
    bot.emptyCamps.set(
      camp.id,
      bot.clockMs + (result === 'empty' ? (kind?.respawnMs ?? 0) : 60_000),
    );
  }
  bot.fail(`no ${name} to fight`);
}

/** Fights the creatures of the species at a camp until one dies. */
function fightAt(bot: Bot, camp: Camp, species: number, name: string): 'won' | 'empty' | 'gaveUp' {
  const stats = fightEntry(bot.enemies, bot.task);
  for (let waited = 0; ;) {
    const foe = nearestFoe(bot, species, new Set());
    if (!foe) {
      if (waited++ >= CAMP_WAIT_S) return 'empty';
      wait(bot, 1000);
      continue;
    }
    stats.fights++;
    const id = foe.id;
    const startMs = bot.clockMs;
    for (let guard = 0; ; guard++) {
      if (guard > 40_000) bot.fail(`the fight with ${name} ${id} does not end`);
      stats.lowest = Math.min(stats.lowest, bot.session.record.health);
      const ate = bot.hunting.eats;
      eatIfLow(bot);
      stats.eats += bot.hunting.eats - ate;
      if (bot.session.record.health < BOT_RETREAT_BELOW && bot.count(Item.COOKED_MEAT) === 0) {
        stats.retreats++;
        retreat(bot, camp);
        walkToCamp(bot, camp, true);
        continue;
      }
      const c = bot.creatures?.get(id) ?? null;
      if (!c || c.state === CreatureState.DYING) {
        stats.kills++;
        bot.giveUpsInARow = 0;
        return 'won';
      }
      if (bot.clockMs - startMs > FIGHT_GIVE_UP_MS) {
        stats.giveUps++;
        if (++bot.giveUpsInARow >= FIGHT_GIVE_UPS_MAX) {
          bot.fail(`gave up on ${FIGHT_GIVE_UPS_MAX} ${name}s in a row`);
        }
        return 'gaveUp';
      }
      const gap = boxGap(c, bot.pose.x, bot.pose.z);
      // Step back from a wind-up the bot has seen for a reaction time; it never reads how
      // much of it is left.
      if (
        c.state === CreatureState.WINDUP &&
        bot.clockMs - c.windupStartMs >= BOT_REACTION_MS &&
        gap <= DODGE_GAP
      ) {
        stepAway(bot, c);
        continue;
      }
      const eye = { x: bot.pose.x, y: bot.pose.y + PLAYER_EYE_HEIGHT, z: bot.pose.z };
      const box = { x: c.x, y: c.y, z: c.z, width: c.width, height: c.height };
      if (distanceToBox(eye.x, eye.y, eye.z, box) <= REACH) {
        if (bot.clockMs < bot.lastHitMs + ATTACK_COOLDOWN_MS) {
          wait(bot, Math.min(100, bot.lastHitMs + ATTACK_COOLDOWN_MS - bot.clockMs));
          continue;
        }
        holdWeapon(bot);
        bot.submit({ kind: 'hit', creature: id });
        bot.lastHitMs = bot.clockMs;
        continue;
      }
      if (c.state === CreatureState.CHASE || c.state === CreatureState.WINDUP) {
        // It comes to the bot.
        wait(bot, 100);
        continue;
      }
      const way = landWay(
        bot,
        (x, y, z) => distanceToBox(x + 0.5, y + PLAYER_EYE_HEIGHT, z + 0.5, box) <= REACH - 0.5,
        { x: Math.floor(c.x), z: Math.floor(c.z) },
        8,
        20_000,
      );
      if (!way || way.length < 2) {
        wait(bot, 250);
        continue;
      }
      bot.walkPath(way, 1);
      bot.loadAround(c.x, c.z);
    }
  }
}

/** One cell straight away from the creature (the standing neighbour farthest from it). */
function stepAway(bot: Bot, c: Creature): void {
  const [x, y, z] = bot.cell;
  const world = { block: (bx: number, by: number, bz: number) => bot.block([bx, by, bz]) };
  let best: { x: number; y: number; z: number } | null = null;
  let bestD = -Infinity;
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    for (const dy of [0, 1, -1]) {
      const nx = x + dx;
      const ny = y + dy;
      const nz = z + dz;
      if (!isStanding(world, nx, ny, nz)) continue;
      // One up needs head room where the bot stands.
      if (dy === 1 && bot.solid([x, y + 2, z])) continue;
      const d = Math.hypot(nx + 0.5 - c.x, nz + 0.5 - c.z);
      if (d > bestD) [best, bestD] = [{ x: nx, y: ny, z: nz }, d];
      break;
    }
  }
  if (!best || bestD <= Math.hypot(bot.pose.x - c.x, bot.pose.z - c.z)) {
    // Nowhere further away: stand and take it.
    wait(bot, 100);
    return;
  }
  bot.walkPath([{ x, y, z }, best]);
}

/**
 * Low health and no food: walks beyond the chase leash, away from the camp, and waits there
 * for full health.
 */
function retreat(bot: Bot, camp: Camp): void {
  leaveCamp(bot, camp);
  for (let guard = 0; bot.session.record.health < HEALTH_MAX; guard++) {
    if (guard > 600) bot.fail('no regeneration while retreating');
    bot.pass(1000);
  }
}

/**
 * After a won fight: walks over land to the nearest cell beyond the chase leash, so the
 * camp's other creatures give up (no digging on the way); stays if there is no such way.
 */
function leaveCampOnFoot(bot: Bot, camp: Camp): void {
  const cx = camp.x + 0.5;
  const cz = camp.z + 0.5;
  const r2 = RETREAT_DISTANCE * RETREAT_DISTANCE;
  const way = landWay(
    bot,
    (x, _y, z) => (x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2 >= r2,
    { x: camp.x, z: camp.z },
    RETREAT_DISTANCE + 4,
    20_000,
  );
  if (way) bot.walkPath(way);
}

/** Walks beyond the chase leash, away from the camp's centre. */
function leaveCamp(bot: Bot, camp: Camp): void {
  const dx = bot.pose.x - (camp.x + 0.5);
  const dz = bot.pose.z - (camp.z + 0.5);
  const d = Math.hypot(dx, dz) || 1;
  const tx = Math.floor(camp.x + (dx / d) * RETREAT_DISTANCE);
  const tz = Math.floor(camp.z + (dz / d) * RETREAT_DISTANCE);
  bot.goTo(surfaceCell(bot, tx, tz));
}
