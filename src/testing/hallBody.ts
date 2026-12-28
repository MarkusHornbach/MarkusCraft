// Test helper: a player's hands, feet and habits in a plain hall, as plans that are stepped at 60 Hz (Story 3 A6).
import type { PlayerRecord } from '../actions/playerRecord';
import type { LocalSession } from '../actions/Session';
import { CreatureState } from '../creatures/brain';
import type { CreatureSim } from '../creatures/CreatureSim';
import { boxGap } from '../enemies/hostile';
import { EAT_MS, SIM_DT, STORY3_FOOD_MAX } from '../game/config';
import { maxHealthOf } from '../health/maxHealth';
import { meleeOf } from '../hunting/attack';
import { healOf } from '../hunting/food';
import { foodCount } from '../hunting/foodLimit';
import { MovementWorld, type MoveInput, NO_INPUT, stepPlayer } from '../player/physics';
import { type PlayerState, createPlayer } from '../player/player';
import { Block } from '../world/blocks';
import type { Cell, HallSite, HallPath } from './plainHall';

export const HALL_PLAYERS = ['careful', 'hasty', 'runs'] as const;
/**
 * `careful`: strikes, eats what a piece fully gives, waits on the islands, burns heartwood when much is
 * missing; `hasty`: strikes, eats and burns late, waits nowhere; `runs`: never strikes, else careful.
 */
export type HallPlayerId = (typeof HALL_PLAYERS)[number];

/** Assumptions about people, no values of the game. */
export interface HallHabits {
  /** Strikes whatever comes in reach while it runs. */
  readonly fights: boolean;
  /** Seconds it stands on an island, from and to. */
  readonly waitS: readonly [number, number];
  /** Eats when this much health is missing, or a piece's whole worth; at most this is left. */
  readonly eatsAt: 'whole piece' | number;
  /** Burns heartwood at the fire when this much is missing; the hasty one only after a death. */
  readonly burnsAt: number;
  /** The torch goes into the next cup from this far (blocks along the way). */
  readonly lightsFrom: number;
  /** Nobody runs on a line: at most this far beside the middle of the way (blocks), drawn per run. */
  readonly sway: number;
}

/** The way is three blocks wide. */
const SWAY = 0.7;

export const HALL_HABITS: Record<HallPlayerId, HallHabits> = {
  careful: {
    fights: true,
    waitS: [1, 3],
    eatsAt: 'whole piece',
    burnsAt: 8,
    lightsFrom: 4.5,
    sway: SWAY,
  },
  hasty: {
    fights: true,
    waitS: [0, 0.3],
    eatsAt: 12,
    burnsAt: Infinity,
    lightsFrom: 4,
    sway: SWAY,
  },
  runs: {
    fights: false,
    waitS: [1, 3],
    eatsAt: 'whole piece',
    burnsAt: 8,
    lightsFrom: 4.5,
    sway: SWAY,
  },
};

/** Who has this little left eats a piece although part of it is wasted. */
const EATS_ANYWAY = 9;
/** From the sword to a torch or back (ms): nothing is struck meanwhile. */
const SWITCH_MS = 250;
/** Pulling a lever, taking a chest's things, looking at the fire (ms). */
export const HANDLE_MS = 1000;
/** A try that lasts longer than this has gone wrong (ms). */
const STUCK_MS = 60_000;
/** Longest wait for a room's answer (ms). */
const ANSWER_MS = 1000;
/** Where a player carries what. */
export const SLOT = { sword: 0, food: 1, torch: 2, wood: 3 } as const;

/** What a player has at a moment. */
export interface Stock {
  readonly health: number;
  /** Pieces of food left. */
  readonly food: number;
}

export class Died extends Error {}

/** One 60 Hz step of a player's plan: the caller moves the world on. */
export type Plan = Generator<void, void, void>;

/** What a body can ask of its session, alone or in a room. */
export interface BodyDoor {
  record(): PlayerRecord;
  hitReadyMs(): number;
  submit(action: Parameters<LocalSession['submit']>[0]): void;
  nowMs(): number;
}

/** A player's hands and feet in a hall: what every plan is made of. */
export class HallBody {
  readonly p: PlayerState;
  readonly input: MoveInput = { ...NO_INPUT };
  dead = false;
  bites = 0;
  eaten = 0;
  burned = 0;
  torches = 0;
  /** Lights reached, and whether to go on from there: a pair waits for each other. */
  lights = 0;
  ready: () => boolean = () => true;
  /** Whether another takes the last torch out. */
  led: () => boolean = () => false;
  private busyUntil = 0;
  private readonly movement: MovementWorld;

  constructor(
    readonly site: HallSite,
    readonly door: BodyDoor,
    readonly habits: HallHabits,
    readonly rng: () => number,
    at: { readonly x: number; readonly y: number; readonly z: number },
  ) {
    this.p = createPlayer(at.x, at.y, at.z);
    this.p.onGround = true;
    this.movement = new MovementWorld(site.world);
  }

  get health(): number {
    return this.door.record().health;
  }

  get missing(): number {
    const record = this.door.record();
    return maxHealthOf(record, this.site.story.rules) - record.health;
  }

  get food(): number {
    return foodCount(this.door.record().slots);
  }

  get heartwood(): number {
    return this.door.record().slots[SLOT.wood]?.count ?? 0;
  }

  get stock(): Stock {
    return { health: this.health, food: this.food };
  }

  /** Strikes the first thing in reach, as the dark-run simulator does. */
  strike(sim: CreatureSim): void {
    const now = this.door.nowMs();
    if (!this.habits.fights || this.dead || now < this.busyUntil || now < this.door.hitReadyMs())
      return;
    const { slots, selectedSlot } = this.door.record();
    const reach = meleeOf(slots[selectedSlot]?.item ?? null).reach;
    for (let i = 0; i < sim.count; i++) {
      const c = sim.creatures[i];
      if (c.state === CreatureState.DYING || boxGap(c, this.p.x, this.p.z) > reach - 0.5) continue;
      this.door.submit({ kind: 'hit', creature: c.id });
      return;
    }
  }

  move(): void {
    if (!this.dead) stepPlayer(this.p, this.input, this.movement, SIM_DT);
  }

  standAt(x: number, y: number, z: number): void {
    Object.assign(this.p, { x, y, z, vx: 0, vy: 0, vz: 0, onGround: true });
  }

  *step(): Plan {
    yield;
    if (this.dead) throw new Died();
  }

  *wait(ms: number): Plan {
    Object.assign(this.input, NO_INPUT);
    for (const end = this.door.nowMs() + ms; this.door.nowMs() < end;) yield* this.step();
  }

  /**
   * Runs along cells; `at` is told after each step how many cells of the way are left. `sway`: so far
   * beside the middle line, but at both ends.
   */
  *run(
    cells: readonly Cell[],
    at: (left: number) => void = () => {},
    [swayX, swayZ]: readonly [number, number] = [0, 0],
  ): Plan {
    const { p, input } = this;
    const until = this.door.nowMs() + STUCK_MS;
    for (let i = 0; i < cells.length; i++) {
      const inside = i >= 2 && i < cells.length - 2;
      const x = cells[i][0] + (inside ? swayX : 0);
      const z = cells[i][2] + (inside ? swayZ : 0);
      while (Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z) > 0.3) {
        p.yaw = Math.atan2(p.x - x - 0.5, p.z - z - 0.5);
        Object.assign(input, NO_INPUT, { forward: 1, sprint: true });
        yield* this.step();
        at(cells.length - 1 - i + Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z));
        if (this.door.nowMs() > until) throw new Error(`stuck at ${p.x}, ${p.z}`);
      }
    }
    Object.assign(input, NO_INPUT);
  }

  select(slot: number): void {
    if (this.door.record().selectedSlot === slot) return;
    this.door.submit({ kind: 'selectSlot', slot });
    this.busyUntil = this.door.nowMs() + SWITCH_MS;
  }

  burns([x, y, z]: Cell): boolean {
    return this.site.world.getBlock(x, y, z) === Block.TORCH;
  }

  /** A torch into the cup, unless it burns. */
  light([x, y, z]: Cell): void {
    if (this.burns([x, y, z])) return;
    this.door.submit({ kind: 'place', x, y, z, slot: SLOT.torch });
    this.torches++;
    // The hand needs its time for the torch, and for the sword again.
    this.busyUntil = this.door.nowMs() + 2 * SWITCH_MS;
  }

  /** Submits, and waits for the answer where it comes through a room. */
  private *ask(action: Parameters<BodyDoor['submit']>[0]): Plan {
    const before = this.door.record();
    this.door.submit(action);
    const until = this.door.nowMs() + ANSWER_MS;
    while (this.door.record() === before && this.door.nowMs() < until) yield* this.step();
  }

  /** Pulls a lever that stays, unless somebody did. */
  *pull([x, y, z]: Cell): Plan {
    yield* this.wait(HANDLE_MS);
    if (this.site.world.getBlock(x, y, z) === Block.LEVER_DOWN)
      yield* this.ask({ kind: 'pull', x, y, z });
  }

  *takeTorch(cup: Cell): Plan {
    const [x, y, z] = cup;
    while (this.led() && this.burns(cup)) yield* this.step();
    if (!this.burns(cup)) return;
    this.door.submit({ kind: 'startBreak', x, y, z });
    for (const until = this.door.nowMs() + STUCK_MS; this.burns(cup);) {
      yield* this.step();
      this.door.submit({ kind: 'break', x, y, z });
      if (this.door.nowMs() > until) throw new Error('the torch stays');
    }
    this.torches--;
  }

  /** The slot of the piece to eat now, or −1. */
  private piece(): number {
    const { missing, health } = this;
    const { eatsAt } = this.habits;
    const { slots } = this.door.record();
    let best = -1;
    let heal = 0;
    slots.forEach((stack, i) => {
      const points = healOf(stack?.item ?? null);
      if (points === 0) return;
      const due = eatsAt === 'whole piece' ? points <= missing : health <= eatsAt;
      if (!due && !(health <= EATS_ANYWAY)) return;
      // The largest that is not wasted, else the smallest.
      const wasted = points > missing;
      const better = best < 0 || (heal > missing ? points < heal : !wasted && points > heal);
      if (better) [best, heal] = [i, points];
    });
    return best;
  }

  *eat(): Plan {
    for (let slot = this.piece(); slot >= 0; slot = this.piece()) {
      const item = this.door.record().slots[slot]?.item;
      if (item === undefined) return;
      yield* this.wait(EAT_MS);
      yield* this.ask({ kind: 'eat', slot, item });
      this.eaten++;
    }
  }

  *island(): Plan {
    const [from, to] = this.habits.waitS;
    yield* this.wait(1000 * (from + this.rng() * (to - from)));
    yield* this.eat();
  }

  /** Whether it would feed a fire now. */
  wouldBurn(afterDeath: boolean): boolean {
    const due = this.habits.burnsAt === Infinity ? afterDeath : this.missing >= this.habits.burnsAt;
    return due && this.heartwood > 0 && this.missing > 0;
  }

  /** Feeds the fire it stands at, if it would. */
  *burn(afterDeath: boolean): Plan {
    if (!this.wouldBurn(afterDeath)) return;
    const [x, y, z] = this.site.bowl;
    this.select(SLOT.wood);
    yield* this.wait(HANDLE_MS);
    this.door.submit({ kind: 'rest', x, y, z });
    this.burned++;
    for (const end = this.door.nowMs() + STUCK_MS; this.missing > 0;) {
      yield* this.wait(100);
      if (this.door.nowMs() > end) throw new Error('the fire heals nobody');
    }
    this.select(SLOT.sword);
  }

  /** From light to light along a row, from its light `from` on. */
  *row(path: HallPath, from = 0): Plan {
    for (let k = from + 1; k < path.lights.length; k++) {
      const { at, cell, cup } = path.lights[k];
      const { lightsFrom, sway } = this.habits;
      const cells = path.cells.slice(path.lights[k - 1].at + 1, at + 1);
      const aside = (): number => (this.rng() * 2 - 1) * sway;
      yield* this.run(
        cells,
        (left) => {
          if (cup && left <= lightsFrom) this.light(cell);
        },
        [aside(), aside()],
      );
      if (k === 1 && path.chest) yield* this.chest(path.chest);
      yield* this.island();
      this.lights++;
      Object.assign(this.input, NO_INPUT);
      while (!this.ready()) yield* this.step();
    }
  }

  /** Takes what fits out of a chest, after eating what does good. */
  private *chest([x, y, z]: Cell): Plan {
    yield* this.eat();
    yield* this.wait(HANDLE_MS);
    if (this.food >= STORY3_FOOD_MAX || !this.site.world.getState(x, y, z)?.slots.some(Boolean))
      return;
    yield* this.ask({ kind: 'takeAll', x, y, z });
    yield* this.eat();
  }
}
