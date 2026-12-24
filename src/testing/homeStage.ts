// Test helper: a player on the ground of its home by night, with the real session, creatures and physics (Story 3 H4, H11).
import { createPlayerRecord, type PlayerRecord } from '../actions/playerRecord';
import { LocalSession, SOLO_PLAYER } from '../actions/Session';
import type { SessionStory } from '../actions/storyRunner';
import { type Cell as WalkCell, walkTo } from '../bot/walk';
import { CreatureState, type PlayerPoint } from '../creatures/brain';
import type { PlacedDark } from '../enemies/darkPack';
import { boxGap } from '../enemies/hostile';
import {
  CREATURE_TICK_STEPS,
  DAY_SECONDS,
  DEATH_OVERLAY_MS,
  FALL_FREE_BLOCKS,
  NIGHT_SECONDS,
  SIM_DT,
} from '../game/config';
import { campfireStand } from '../health/respawn';
import { isNight } from '../health/rest';
import { meleeOf } from '../hunting/attack';
import { Item } from '../items/items';
import { MovementWorld, type MoveInput, NO_INPUT, stepPlayer } from '../player/physics';
import { createPlayer } from '../player/player';
import type { HomeGround, HomeSite } from './homeGround';
import { simOf } from './homeNights';
import type { Cell } from './homeSite';

/** XP of level 5: 28 health. */
const LEVEL_5_XP = 240;

type Goal = (x: number, y: number, z: number) => boolean;

export interface StageOptions {
  readonly ground: HomeGround;
  readonly site: HomeSite;
  readonly dark: PlacedDark;
  readonly stand: readonly [number, number, number];
  readonly slots: PlayerRecord['slots'];
  readonly story: SessionStory;
  /** The time of day it begins at. */
  readonly time: number;
  /** False: it never strikes back. */
  readonly fights?: boolean;
  /** A sleep moved the clock. */
  onWake?(nowMs: number): void;
  /** Asked after every step; false ends every walk and wait. */
  goesOn(nowMs: number): boolean;
}

export interface Harm {
  bites: number;
  lost: number;
  died: number;
}

export const near =
  (cell: Cell, r: number): Goal =>
  (x, y, z) =>
    Math.hypot(x - cell[0], y - cell[1], z - cell[2]) <= r;

/** The player, its session and the creatures; `tick` is one step of all of them. */
export function homeStage(o: StageOptions) {
  const { world, view } = o.site;
  const sim = simOf(world, o.time, o.dark);
  const p = createPlayer(...o.stand);
  p.onGround = true;
  let time = o.time;
  let deadUntil = -1;
  const harm: Harm = { bites: 0, lost: 0, died: 0 };
  let steps = 0;
  const nowMs = (): number => steps * SIM_DT * 1000;
  const pose = () => ({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: 0 });
  const session = new LocalSession(
    { world, mode: 'gathering', pose, nowMs, creatures: () => sim },
    {
      ...createPlayerRecord('gathering'),
      xp: LEVEL_5_XP,
      health: 28,
      respawn: o.ground.bowl,
      slots: o.slots,
      selectedSlot: 0,
    },
    {
      onBlocks: () => {},
      onPlayer: () => {},
      onResult: () => {},
      onTime: (t) => {
        time = t;
        o.onWake?.(nowMs());
      },
    },
    undefined,
    undefined,
    o.story,
  );
  const movement = new MovementWorld(world);
  const input: MoveInput = { ...NO_INPUT };
  const player: PlayerPoint = { x: p.x, y: p.y, z: p.z, id: SOLO_PLAYER, target: true };
  const reach = meleeOf(Item.STONE_SWORD).reach;

  /** One step of everything. False: the run is over. */
  const tick = (): boolean => {
    steps++;
    const now = nowMs();
    if (steps % 4 === 0)
      time = Math.min(1, time + (4 * SIM_DT) / (2 * (isNight(time) ? NIGHT_SECONDS : DAY_SECONDS)));
    if (time >= 1) time = 0;
    session.noteTime(now);
    session.noteStory({ feet: p, time });
    if (steps % CREATURE_TICK_STEPS === 0) {
      Object.assign(player, { x: p.x, y: p.y, z: p.z, target: now > deadUntil });
      sim.setTime(time);
      sim.step(now, [player], view);
      for (let i = 0; i < sim.strikes.count; i++) {
        const { damage } = sim.strikes.items[i];
        harm.bites++;
        harm.lost += damage;
        if (!session.damage({ cause: 'creature', amount: damage })) continue;
        harm.died++;
        deadUntil = now + DEATH_OVERLAY_MS;
        const stand = campfireStand(session.record.respawn, world);
        if (!stand) throw new Error('nowhere to wake');
        Object.assign(p, { x: stand.x, y: stand.y, z: stand.z, vx: 0, vy: 0, vz: 0 });
      }
    }
    if (o.fights !== false && now >= session.vitals.hitReadyMs)
      for (let i = 0; i < sim.count; i++) {
        const c = sim.creatures[i];
        if (c.state === CreatureState.DYING || boxGap(c, p.x, p.z) > reach - 0.5) continue;
        session.submit({ kind: 'hit', creature: c.id });
        break;
      }
    stepPlayer(p, input, movement, SIM_DT);
    return o.goesOn(now);
  };
  const wait = (ms: number): void => {
    Object.assign(input, NO_INPUT);
    for (const end = nowMs() + ms; nowMs() < end && tick(););
  };
  const walk = { block: (x: number, y: number, z: number) => world.getBlock(x, y, z) };
  /** Goes to a cell `goal` accepts; false if there is no way, it died, or a bite came and `flees`. */
  const go = (goal: Goal, how: { flees?: boolean; walks?: boolean } = {}): boolean => {
    const path: WalkCell[] = [];
    const start = { x: Math.floor(p.x), y: Math.floor(p.y + 0.01), z: Math.floor(p.z) };
    if (walkTo(walk, start, goal, { path, maxDrop: FALL_FREE_BLOCKS }) === null) return false;
    const { died, bites } = harm;
    for (const cell of path) {
      const by = nowMs() + 4000;
      while (Math.hypot(cell.x + 0.5 - p.x, cell.z + 0.5 - p.z) > 0.3) {
        p.yaw = Math.atan2(p.x - cell.x - 0.5, p.z - cell.z - 0.5);
        Object.assign(input, {
          ...NO_INPUT,
          forward: 1,
          sprint: !how.walks,
          jump: cell.y > p.y + 0.1,
        });
        if (!tick() || harm.died > died || nowMs() > by) return false;
        if (how.flees && harm.bites > bites) return false;
      }
    }
    Object.assign(input, NO_INPUT);
    return true;
  };
  return { session, sim, player: p, harm, nowMs, time: () => time, tick, wait, go };
}
