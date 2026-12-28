// The goal bot asks the fight policy (Balance 1a, plan 6.9): the foes as the bot sees them, one decision, and the cell steps that carry it out.
import { BOT_REACTION_MS, BOT_RETREAT_BELOW, HEALTH_MAX, PLAYER_EYE_HEIGHT } from '../game/config';
import { type Creature, CreatureState } from '../creatures/brain';
import { isFighting } from '../enemies/hostile';
import {
  type FightMemory,
  type FightMove,
  type FightStyle,
  type FoeView,
  botStyle,
  decide,
} from '../combat/policy';
import { isCovered } from '../combat/sight';
import type { CreatureBox } from '../hunting/attack';
import type { Bot } from './Bot';
import { wait } from './hunt';
import { type Cell as WalkCell, isStanding } from './walk';

/** The bot's style: attentive, a fixed reaction, food and retreat allowed (plan 6.9). */
export const BOT_STYLE = botStyle(BOT_REACTION_MS, BOT_RETREAT_BELOW);

const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** When the bot first saw each creature's present state (calm states, the chase, the rest). */
export type SeenStates = Map<number, { state: number; since: number }>;

/**
 * How long the bot has seen a creature's state: a wind-up and a telegraph from their start
 * (they are drawn from it, and the bot may have been walking), any other state from the
 * decision step that first saw it.
 */
function seenMs(bot: Bot, c: Creature, seen: SeenStates): number {
  if (c.state === CreatureState.WINDUP && c.windupStartMs >= 0)
    return bot.clockMs - c.windupStartMs;
  if (c.state === CreatureState.TELEGRAPH && c.telegraphStartMs >= 0) {
    return bot.clockMs - c.telegraphStartMs;
  }
  let mark = seen.get(c.id);
  if (!mark || mark.state !== c.state) {
    mark = { state: c.state, since: bot.clockMs };
    seen.set(c.id, mark);
  }
  return bot.clockMs - mark.since;
}

/** Story 3 B4: whether a wall hides a creature from somebody whose feet stand there. */
export function coveredFrom(bot: Bot, x: number, y: number, z: number, box: CreatureBox): boolean {
  const eye = { x, y: y + PLAYER_EYE_HEIGHT, z };
  return isCovered((bx, by, bz) => bot.block([bx, by, bz]), eye, box);
}

/** The live creatures `wanted` accepts, as foe rows; `walls`: which of them a wall hides. */
export function botFoes(
  bot: Bot,
  wanted: (c: Creature) => boolean,
  seen: SeenStates,
  walls = false,
): FoeView[] {
  const sim = bot.startCreatures();
  const out: FoeView[] = [];
  for (let i = 0; i < sim.count; i++) {
    const c = sim.creatures[i];
    if (c.state === CreatureState.DYING || !wanted(c)) continue;
    out.push({
      id: c.id,
      x: c.x,
      y: c.y,
      z: c.z,
      width: c.width,
      height: c.height,
      state: c.state,
      yaw: c.yaw,
      seenMs: seenMs(bot, c, seen),
      fighting: isFighting(c),
      ...(walls && coveredFrom(bot, bot.pose.x, bot.pose.y, bot.pose.z, c)
        ? { covered: true }
        : {}),
    });
  }
  return out;
}

/** Free standing cells beside the bot on one side of a line through it (the side-step). */
function freeSide(bot: Bot, sign: 1 | -1, fx: number, fz: number): number {
  const [x, y, z] = bot.cell;
  const world = walkWorld(bot);
  let n = 0;
  for (const [dx, dz] of SIDES) {
    // The side of the line along (fx, fz): the sign of the cross product.
    if (Math.sign(dx * fz - dz * fx) !== sign) continue;
    if (isStanding(world, x + dx, y, z + dz)) n++;
  }
  return n;
}

/**
 * The bot's style for its health now: Trial 1c: full health may be more than the adventure's,
 * and where waiting does not heal a retreat only makes the foes whole, so there is none.
 */
function styleOf(bot: Bot): FightStyle {
  const full = bot.fullHealth;
  if (full === HEALTH_MAX && !bot.healsByFire) return BOT_STYLE;
  const style = botStyle(BOT_REACTION_MS, BOT_RETREAT_BELOW, full);
  return bot.healsByFire ? { ...style, retreats: false } : style;
}

/** One decision of the bot's style. `food`: whether the bot has food to eat. */
export function botDecide(
  bot: Bot,
  foes: readonly FoeView[],
  food: boolean,
  memory: FightMemory,
): FightMove {
  return decide(
    {
      x: bot.pose.x,
      y: bot.pose.y,
      z: bot.pose.z,
      hp: bot.session.record.health,
      melee: bot.melee(),
      hitReadyMs: bot.hitReadyMs,
      nowMs: bot.clockMs,
      foodSlot: food ? 0 : -1,
      foes,
      freeSide: (sign, fx, fz) => freeSide(bot, sign, fx, fz),
    },
    styleOf(bot),
    memory,
  );
}

/** The world the walk search reads: the bot's blocks. */
export function walkWorld(bot: Bot) {
  return { block: (x: number, y: number, z: number) => bot.block([x, y, z]) };
}

/**
 * One cell away from a point: the standing neighbour (same height, one up with head room,
 * one down) farthest from it; `floorY` keeps the step on one floor, `keep` refuses cells (a
 * fight's area). Nowhere farther: waits.
 */
export function stepFrom(
  bot: Bot,
  px: number,
  pz: number,
  floorY: number | null = null,
  keep: ((x: number, z: number) => boolean) | null = null,
): void {
  const [x, y, z] = bot.cell;
  const world = walkWorld(bot);
  let best: WalkCell | null = null;
  let bestD = Math.hypot(bot.pose.x - px, bot.pose.z - pz);
  for (const [dx, dz] of SIDES) {
    for (const dy of floorY === null ? [0, 1, -1] : [0]) {
      const nx = x + dx;
      const ny = y + dy;
      const nz = z + dz;
      if (!isStanding(world, nx, ny, nz)) continue;
      if (dy === 1 && bot.solid([x, y + 2, z])) continue;
      if (keep && !keep(nx + 0.5, nz + 0.5)) break;
      const d = Math.hypot(nx + 0.5 - px, nz + 0.5 - pz);
      if (d > bestD) [best, bestD] = [{ x: nx, y: ny, z: nz }, d];
      break;
    }
  }
  if (best) bot.walkPath([{ x, y, z }, best]);
  else wait(bot, 100);
}

/** One cell along a direction (the side-step): the standing neighbour most along it. */
export function stepAlong(
  bot: Bot,
  dx: number,
  dz: number,
  keep: ((x: number, z: number) => boolean) | null = null,
): void {
  const [x, y, z] = bot.cell;
  const world = walkWorld(bot);
  let best: WalkCell | null = null;
  let bestDot = 0.3;
  for (const [sx, sz] of SIDES) {
    if (!isStanding(world, x + sx, y, z + sz)) continue;
    if (keep && !keep(x + sx + 0.5, z + sz + 0.5)) continue;
    const dot = sx * dx + sz * dz;
    if (dot > bestDot) [best, bestDot] = [{ x: x + sx, y, z: z + sz }, dot];
  }
  if (best) bot.walkPath([{ x, y, z }, best]);
  else wait(bot, 100);
}

/** The foe a `moveTo` of the policy walks to (it names a foe's position), or null. */
export function foeAt(foes: readonly FoeView[], x: number, z: number): FoeView | null {
  for (const f of foes) if (f.x === x && f.z === z) return f;
  return null;
}
