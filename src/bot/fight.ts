// The goal bot's fights (Phase 9 part D): keeping out of hostile zones while hunting, and in
// chapter 7 walking to a hostile camp and fighting it through the fight policy (Balance 1a:
// `src/combat/policy.ts`, `policyFight.ts`), retreating when low; what it measured.
import {
  BOT_REACTION_MS,
  BOT_RETREAT_BELOW,
  HEALTH_MAX,
  HOSTILE_CHASE_LEASH,
  PLAYER_EYE_HEIGHT,
} from '../game/config';
import { type Creature, CreatureState } from '../creatures/brain';
import type { Camp } from '../creatures/camps';
import { type CreatureGround, feetInGround } from '../creatures/ground';
import { speciesById } from '../creatures/species';
import { HOSTILE_ZONE } from '../enemies/tiers';
import { distanceToBox } from '../hunting/attack';
import { Item } from '../items/items';
import type { Bot } from './Bot';
import { freshMemory } from '../combat/policy';
import { holdWeapon, landWay, surfaceCell, wait, walkToCamp } from './hunt';
import {
  type SeenStates,
  botDecide,
  botFoes,
  coveredFrom,
  foeAt,
  stepAlong,
  stepFrom,
} from './policyFight';

/** How far the bot looks for a hostile camp to fight at (blocks from where it stands). */
export const FIGHT_CAMP_RADIUS = 320;
/** A player's reaction (Balance 1: in `config.ts`, shared with the fight policy). */
export { BOT_REACTION_MS, BOT_RETREAT_BELOW };
/** Bot time after which the bot gives up a fight and tries another camp. */
export const FIGHT_GIVE_UP_MS = 90_000;
/** Give-ups in a row that fail the run. */
export const FIGHT_GIVE_UPS_MAX = 5;
/** How far from the camp's centre the retreat goes: beyond the chase leash. */
const RETREAT_DISTANCE = HOSTILE_CHASE_LEASH + 12;
/** The bot fights this far inside the chase leash of the camp's centre (blocks). */
const FIGHT_LEASH_MARGIN = 6;
/** Creatures farther from the bot than this are not fought (another camp's). */
const FIGHT_RADIUS = 40;
/** Waiting for a camp's creatures to appear: this many seconds of bot time at most. */
const CAMP_WAIT_S = 30;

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
  /** Balance 1a: creatures a camp mate's fight pulled in, and the bot time of the fights. */
  campPulls: number;
  fightMs: number;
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
      campPulls: 0,
      fightMs: 0,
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
  // Story 1a: a story world without natural camps has no hostile grid camps either.
  if (sim.planner.natural) sim.planner.hostile.campsIn(minX - r, minZ - r, maxX + r, maxZ + r, out);
  // Story 1a: the story's camps placed now count like natural ones.
  for (const c of sim.placedStoryCamps()) {
    if (c.x >= minX - r && c.x <= maxX + r && c.z >= minZ - r && c.z <= maxZ + r) out.push(c);
  }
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

/**
 * Fights a camp through the fight policy (Balance 1a, plan 6.9): every creature of the
 * species within `FIGHT_RADIUS` is a foe, the nearest that is not winding up first; it ends
 * won when at least one died and none fights the bot any more.
 */
function fightAt(
  bot: Bot,
  camp: Camp,
  species: number,
  name: string,
  ground: CreatureGround | null = null,
): 'won' | 'empty' | 'gaveUp' {
  const stats = fightEntry(bot.enemies, bot.task);
  const sim = bot.startCreatures();
  const near = (c: Creature): boolean =>
    c.species.id === species && Math.hypot(c.x - bot.pose.x, c.z - bot.pose.z) <= FIGHT_RADIUS;
  for (let waited = 0; botFoes(bot, near, new Map()).length === 0;) {
    if (waited++ >= CAMP_WAIT_S) return 'empty';
    wait(bot, 1000);
  }
  stats.fights++;
  const startMs = bot.clockMs;
  const pulls = sim.stats.campPulls;
  const seen: SeenStates = new Map();
  const memory = freshMemory();
  const alive = new Set<number>();
  let kills = 0;
  const cx = camp.x + 0.5;
  const cz = camp.z + 0.5;
  // Trial 1b: in a closed ground the whole fight stays inside it.
  const inArea = (x: number, z: number): boolean =>
    ground
      ? feetInGround(ground, { x, y: bot.pose.y, z })
      : Math.hypot(x - cx, z - cz) <= HOSTILE_CHASE_LEASH - FIGHT_LEASH_MARGIN;
  const end = (result: 'won' | 'gaveUp'): 'won' | 'gaveUp' => {
    stats.fightMs += bot.clockMs - startMs;
    stats.campPulls += sim.stats.campPulls - pulls;
    return result;
  };
  for (let guard = 0; ; guard++) {
    if (guard > 40_000) bot.fail(`the fight with the ${name}s does not end`);
    stats.lowest = Math.min(stats.lowest, bot.session.record.health);
    const foes = botFoes(bot, near, seen, ground !== null);
    // A foe the bot saw alive that is gone or dying now was killed.
    for (const id of alive) {
      const c = sim.get(id);
      if (!c || c.state === CreatureState.DYING) {
        alive.delete(id);
        kills++;
        stats.kills++;
        bot.giveUpsInARow = 0;
      }
    }
    for (const f of foes) alive.add(f.id);
    if (kills > 0 && !foes.some((f) => f.fighting)) return end('won');
    if (foes.length === 0) return end(kills > 0 ? 'won' : 'gaveUp');
    if (bot.clockMs - startMs > FIGHT_GIVE_UP_MS) {
      stats.giveUps++;
      if (++bot.giveUpsInARow >= FIGHT_GIVE_UPS_MAX) {
        bot.fail(`gave up on ${FIGHT_GIVE_UPS_MAX} ${name}s in a row`);
      }
      return end('gaveUp');
    }
    holdWeapon(bot);
    const move = botDecide(bot, foes, bot.count(Item.COOKED_MEAT) > 0, memory);
    // The fight stays well inside the chase leash: beyond it the camp gives up and heals
    // (Balance 1a: dodges drifted fights out until no foe ever died).
    if (
      move.kind !== 'hit' &&
      move.kind !== 'eat' &&
      move.kind !== 'retreat' &&
      !inArea(bot.pose.x, bot.pose.z)
    ) {
      stepAlong(bot, cx - bot.pose.x, cz - bot.pose.z);
      continue;
    }
    switch (move.kind) {
      case 'hit':
        holdWeapon(bot);
        bot.submit({ kind: 'hit', creature: move.id });
        break;
      case 'wait':
        wait(bot, bot.clockMs < bot.hitReadyMs ? Math.min(100, bot.hitReadyMs - bot.clockMs) : 100);
        break;
      case 'eat':
        bot.eat(Item.COOKED_MEAT);
        stats.eats++;
        break;
      case 'retreat':
        stats.retreats++;
        retreat(bot, camp);
        walkToCamp(bot, camp, true);
        break;
      case 'moveAway':
        stepFrom(bot, move.x, move.z, null, inArea);
        break;
      case 'sideStep':
        stepAlong(bot, move.dx, move.dz, ground ? inArea : null);
        break;
      case 'moveTo': {
        const f = foeAt(foes, move.x, move.z);
        // A foe that fights comes to the bot; a calm one is walked up to.
        if (!f || f.fighting) {
          wait(bot, 100);
          break;
        }
        const box = { x: f.x, y: f.y, z: f.z, width: f.width, height: f.height };
        const way = landWay(
          bot,
          (x, y, z) =>
            distanceToBox(x + 0.5, y + PLAYER_EYE_HEIGHT, z + 0.5, box) <=
              bot.melee().reach - 0.5 && !(ground && coveredFrom(bot, x + 0.5, y, z + 0.5, box)),
          { x: Math.floor(f.x), z: Math.floor(f.z) },
          8,
          20_000,
        );
        if (!way || way.length < 2) {
          wait(bot, 250);
          break;
        }
        bot.walkPath(way, 1);
        bot.loadAround(f.x, f.z);
        break;
      }
    }
  }
}

/**
 * Trial 1b: beats a placed story camp with a closed ground: steps in and fights until all of
 * it is dead at once (`beaten`); a fight broken off starts anew against a whole camp.
 */
export function beatCamp(bot: Bot, campId: number, beaten: () => boolean): void {
  const camp = bot
    .startCreatures()
    .placedStoryCamps()
    .find((c) => c.id === campId);
  const ground = camp?.ground;
  if (!camp || !ground) {
    bot.fail(`story camp ${campId} is not there to beat`);
    return;
  }
  const name = speciesById(camp.species)?.name ?? `species ${camp.species}`;
  for (let attempt = 0; attempt < FIGHT_GIVE_UPS_MAX; attempt++) {
    const inside = (x: number, y: number, z: number): boolean => feetInGround(ground, { x, y, z });
    if (!inside(...bot.cell) && !bot.walkOn(inside)) bot.fail(`no way into the ${name}s' ground`);
    bot.loadAround(camp.x, camp.z);
    fightAt(bot, camp, camp.species, name, ground);
    if (beaten()) return;
  }
  bot.fail(`the ${name}s' ground is not beaten`);
}

/**
 * Low health and no food: walks beyond the chase leash, away from the camp, and waits there
 * for full health.
 */
function retreat(bot: Bot, camp: Camp): void {
  leaveCamp(bot, camp);
  for (let guard = 0; bot.session.record.health < bot.fullHealth; guard++) {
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
