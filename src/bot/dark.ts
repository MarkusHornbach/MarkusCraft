// The bot in a story's dark areas (Trial 1d): from light to light at a sprint, eating in the light first.
import {
  BOT_MIN_HEALTH,
  CHUNK_SIZE,
  MURKLING_BITE,
  MURKLING_BITE_EVERY_MS,
  SPRINT_SPEED,
} from '../game/config';
import { FOODS, healOf } from '../hunting/food';
import { darkAreasOf } from '../story/dark';
import type { Story } from '../story/story';
import type { Bot } from './Bot';
import type { Cell as WalkCell } from './walk';

/** What the bot's way through the dark came to (tests, the report). */
export interface BotDark {
  /** Runs from one light to the next, and their dark steps in order. */
  runs: number;
  readonly steps: number[];
  eats: number;
}

export function emptyDark(): BotDark {
  return { runs: 0, steps: [], eats: 0 };
}

/** The Murklings see the light of their area only in lit chunks: the bot lights them at the start. */
export function lightDarkAreas(bot: Bot, story: Story): void {
  for (const { ground } of darkAreasOf(story)) {
    for (const { from, to } of ground) {
      const [x0, z0, x1, z1] = [from[0], from[2], to[0], to[2]].map((v) =>
        Math.floor(v / CHUNK_SIZE),
      );
      for (let cz = z0 - 2; cz <= z1 + 2; cz++) {
        for (let cx = x0 - 2; cx <= x1 + 2; cx++) bot.world.generate(cx, cz);
      }
      for (let cz = z0 - 1; cz <= z1 + 1; cz++) {
        for (let cx = x0 - 1; cx <= x1 + 1; cx++) {
          if (!bot.world.getChunk(cx, cz)?.light) bot.world.light(cx, cz);
        }
      }
    }
  }
}

/** Health a run of so many dark steps costs at a sprint, by the bites' clock. */
export function darkCost(steps: number): number {
  const ms = (1000 * steps) / SPRINT_SPEED;
  return Math.floor(ms / MURKLING_BITE_EVERY_MS) * MURKLING_BITE;
}

/**
 * Walks a way that may lead through a dark area: lit cells at its usual pace, each run of dark
 * ones without a stop at a sprint. Before a run it eats in the light until it can bear the run
 * and one bite more; without the food for that the run fails, naming the steps.
 */
export function walkDark(bot: Bot, path: readonly WalkCell[]): void {
  const dark = (c: WalkCell): boolean =>
    bot.creatures?.darkAt({ x: c.x + 0.5, y: c.y, z: c.z + 0.5 }) ?? false;
  for (let i = 1; i < path.length;) {
    // The packs look at the light as they wake: a moment after coming near.
    if (!dark(path[i])) {
      bot.walkPath([path[i - 1], path[i]]);
      i++;
      continue;
    }
    let end = i;
    while (end < path.length && dark(path[end])) end++;
    const steps = end - i;
    if (!dark(path[i - 1])) prepare(bot, steps);
    // Through to the first lit cell.
    const run = path.slice(i - 1, Math.min(end + 1, path.length));
    bot.walkPath(run, Infinity, SPRINT_SPEED);
    bot.darkRuns.runs++;
    bot.darkRuns.steps.push(steps);
    i = end + 1;
  }
}

function prepare(bot: Bot, steps: number): void {
  const need = Math.min(bot.fullHealth, darkCost(steps) + MURKLING_BITE + BOT_MIN_HEALTH);
  const foods = [...FOODS].sort((a, b) => healOf(b) - healOf(a));
  while (bot.session.record.health < need) {
    const food = foods.find((f) => bot.count(f) > 0);
    if (food === undefined) bot.fail(`too hurt for ${steps} dark steps and nothing to eat`);
    bot.eat(food);
    bot.darkRuns.eats++;
  }
}
