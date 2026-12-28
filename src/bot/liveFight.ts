// The bot's fight in real time (Trial 1g): 60 steps a second with the real physics, as the duel simulator's player.
import { feetInGround, type CreatureGround } from '../creatures/ground';
import { CreatureState } from '../creatures/brain';
import { SpeciesId } from '../creatures/species';
import { duelStyle, towards, wayInside } from '../combat/duel';
import { type FightStyle, type FoeView, decide, freshMemory } from '../combat/policy';
import { stepRound } from '../combat/sight';
import { DUEL_TIMEOUT_MS, EAT_MS, SIM_DT } from '../game/config';
import { Item } from '../items/items';
import { isFighting } from '../enemies/hostile';
import { MovementWorld, NO_INPUT, type MoveInput, stepPlayer } from '../player/physics';
import { createPlayer } from '../player/player';
import type { Bot } from './Bot';
import { holdWeapon } from './hunt';
import { coveredFrom } from './policyFight';

/** How a test player fights. */
export interface LiveStyle {
  readonly kind: FightStyle['kind'];
  readonly reactionMs: number;
  /** A foe's new state is noticed this much later at most (ms, drawn per state). */
  readonly noticeMs: number;
  readonly eats: boolean;
  /** Story 3 B4b: walls stand on the ground: what they hide is out of the hand's way, and it walks round them. */
  readonly walls?: boolean;
}

/**
 * Fights the stumps of a closed ground until `beaten` (true) or time is up (false). A death
 * ends it as everywhere in the bot, by its error.
 */
export function fightLive(
  bot: Bot,
  ground: CreatureGround,
  style: LiveStyle,
  rng: () => number,
  beaten: () => boolean,
): boolean {
  const sim = bot.startCreatures();
  const plan = duelStyle(style.kind, style.reactionMs, style.eats, bot.fullHealth);
  const memory = freshMemory();
  const movement = new MovementWorld(bot.world);
  const p = createPlayer(bot.pose.x, bot.pose.y, bot.pose.z);
  p.onGround = true;
  const input: MoveInput = { ...NO_INPUT };
  const seen = new Map<number, { state: number; since: number }>();
  const foes: FoeView[] = [];
  const endMs = bot.clockMs + DUEL_TIMEOUT_MS;
  let eatUntil = -1;
  holdWeapon(bot);
  while (bot.clockMs < endMs) {
    bot.pose = { x: p.x, y: p.y, z: p.z };
    bot.pass(1000 * SIM_DT);
    const now = bot.clockMs;
    foes.length = 0;
    for (let i = 0; i < sim.count; i++) {
      const c = sim.creatures[i];
      if (c.species.id !== SpeciesId.SNARLSTUMP || c.state === CreatureState.DYING) continue;
      if (!feetInGround(ground, c)) continue;
      let mark = seen.get(c.id);
      if (!mark || mark.state !== c.state) {
        mark = { state: c.state, since: now + rng() * style.noticeMs };
        seen.set(c.id, mark);
      }
      const { id, x, y, z, width, height, state, yaw } = c;
      const fighting = isFighting(c);
      foes.push({
        id,
        x,
        y,
        z,
        width,
        height,
        state,
        yaw,
        seenMs: now - mark.since,
        fighting,
        ...(style.walls && coveredFrom(bot, p.x, p.y, p.z, c) ? { covered: true } : {}),
      });
    }
    // Somebody else in the room struck the last blow.
    if (foes.length === 0 && beaten()) {
      settle(bot);
      return true;
    }
    if (eatUntil >= 0 && now >= eatUntil) {
      bot.hold(Item.COOKED_MEAT);
      const slot = bot.session.record.selectedSlot;
      bot.submit({ kind: 'eat', slot, item: Item.COOKED_MEAT });
      bot.hunting.eats++;
      holdWeapon(bot);
      eatUntil = -1;
    }
    const eating = eatUntil >= 0;
    const move = decide(
      {
        ...bot.pose,
        hp: bot.session.record.health,
        melee: bot.melee(),
        hitReadyMs: bot.hitReadyMs,
        nowMs: now,
        foodSlot: style.eats && !eating && bot.count(Item.COOKED_MEAT) > 0 ? 0 : -1,
        foes,
      },
      plan,
      memory,
    );
    let dir: [number, number] | null = null;
    let round = false;
    switch (move.kind) {
      case 'hit':
        // Not `submit`: a blow that just misses is refused and costs nothing.
        if (!eating) bot.session.submit({ kind: 'hit', creature: move.id });
        if (beaten()) {
          settle(bot);
          return true;
        }
        break;
      case 'moveTo':
        dir = towards(p.x, p.z, move.x, move.z);
        if (foes.some((f) => f.covered && f.x === move.x && f.z === move.z)) {
          const step = stepRound((x, y, z) => bot.block([x, y, z]), ground, p, move.x, move.z);
          round = step !== null;
          if (step) dir = towards(p.x, p.z, step.x, step.z);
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
        eatUntil = now + EAT_MS;
        break;
      case 'wait':
        break;
    }
    if (dir && !round) dir = wayInside(bot.world, ground, p, dir);
    input.forward = dir ? 1 : 0;
    if (dir) p.yaw = Math.atan2(-dir[0], -dir[1]);
    stepPlayer(p, input, movement, SIM_DT);
  }
  settle(bot);
  return false;
}

/** Back to the middle of its cell, from where the bot walks on. */
function settle(bot: Bot): void {
  const [x, y, z] = bot.cell;
  bot.pose = { x: x + 0.5, y, z: z + 0.5 };
}
